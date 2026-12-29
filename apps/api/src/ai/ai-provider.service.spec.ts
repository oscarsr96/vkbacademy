import * as fs from 'fs';
import * as path from 'path';
import { ConfigService } from '@nestjs/config';
import { APIConnectionTimeoutError } from '@anthropic-ai/sdk';
import { AiUsageService } from './ai-usage.service';
import { AiProviderService } from './ai-provider.service';

// Mock de @anthropic-ai/sdk (default export). Conserva las clases de error
// reales (p. ej. APIConnectionTimeoutError) vía requireActual.
const mockAnthropicCreate = jest.fn();
const mockAnthropicStream = jest.fn();
jest.mock('@anthropic-ai/sdk', () => ({
  ...jest.requireActual('@anthropic-ai/sdk'),
  __esModule: true,
  default: jest.fn().mockImplementation(() => ({
    messages: { create: mockAnthropicCreate, stream: mockAnthropicStream },
  })),
}));

const MODEL = 'claude-haiku-4-5-20251001';

function createProvider(overrides: Record<string, string | undefined> = {}) {
  const env: Record<string, string | undefined> = {
    ANTHROPIC_API_KEY: 'test-anthropic-key',
    ...overrides,
  };
  const config = { get: jest.fn((key: string) => env[key]) } as unknown as ConfigService;
  // El registro de consumo se stubea: los tests que lo comprueban leen `usage`
  const usage = { record: jest.fn(), estimateMicroUsd: jest.fn(() => 0) };
  const provider = new AiProviderService(config, usage as unknown as AiUsageService);
  return Object.assign(provider, { __usage: usage });
}

const respuesta = (text: string, extra: Record<string, unknown> = {}) => ({
  content: [{ type: 'text', text }],
  stop_reason: 'end_turn',
  usage: { input_tokens: 500, output_tokens: 250 },
  ...extra,
});

describe('AiProviderService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // La política de privacidad promete a las familias que las preguntas y fotos
  // solo van a Anthropic, y las condiciones de Gemini excluyen a menores.
  describe('solo Anthropic', () => {
    it('ignora una configuración antigua que aún pida Gemini', async () => {
      const fetchSpy = jest.spyOn(global, 'fetch');
      mockAnthropicCreate.mockResolvedValue(respuesta('{"ok":true}'));

      const provider = createProvider({ AI_PROVIDER: 'gemini', GEMINI_API_KEY: 'clave-vieja' });

      await expect(provider.generate('prompt', 512)).resolves.toBe('{"ok":true}');
      expect(mockAnthropicCreate).toHaveBeenCalledTimes(1);
      expect(fetchSpy).not.toHaveBeenCalled();
      fetchSpy.mockRestore();
    });

    it('la API no depende del SDK de Google', () => {
      const pkg = fs.readFileSync(path.resolve(__dirname, '../../package.json'), 'utf-8');
      expect(pkg).not.toMatch(/@google\/gen/);
    });
  });

  describe('generate', () => {
    it('sin ANTHROPIC_API_KEY falla nombrando la clave que falta', async () => {
      const provider = createProvider({ ANTHROPIC_API_KEY: undefined });
      await expect(provider.generate('prompt', 512)).rejects.toThrow('ANTHROPIC_API_KEY');
    });

    it('una respuesta cortada por max_tokens es un error claro, no JSON roto', async () => {
      mockAnthropicCreate.mockResolvedValue(
        respuesta('{"title":"a medio gene', { stop_reason: 'max_tokens' }),
      );
      await expect(createProvider().generate('prompt', 512)).rejects.toThrow(/truncada.*512/);
    });

    it('usa el timeout configurado, y 60000ms si no hay', async () => {
      mockAnthropicCreate.mockResolvedValue(respuesta('{}'));

      await createProvider({ AI_TIMEOUT_MS: '5000' }).generate('prompt', 512);
      expect(mockAnthropicCreate).toHaveBeenLastCalledWith(expect.anything(), { timeout: 5000 });

      await createProvider().generate('prompt', 512);
      expect(mockAnthropicCreate).toHaveBeenLastCalledWith(expect.anything(), { timeout: 60000 });
    });

    it('convierte un timeout en un error descriptivo', async () => {
      mockAnthropicCreate.mockRejectedValue(new APIConnectionTimeoutError());
      const provider = createProvider({ AI_TIMEOUT_MS: '5000' });
      await expect(provider.generate('prompt', 512)).rejects.toThrow(/5000ms.*timeout/i);
    });
  });

  // ─── Registro de consumo ─────────────────────────────────────────────────────

  describe('atribución del consumo', () => {
    const context = { userId: 'user1', category: 'COURSE' as const };

    it('registra los tokens que devuelve el SDK', async () => {
      mockAnthropicCreate.mockResolvedValue(respuesta('{"ok":true}'));
      const provider = createProvider();

      await provider.generate('prompt', 512, context);

      expect(provider.__usage.record).toHaveBeenCalledWith(context, {
        provider: 'haiku',
        model: MODEL,
        inputTokens: 500,
        outputTokens: 250,
      });
    });

    it('sin contexto de atribución no registra nada', async () => {
      mockAnthropicCreate.mockResolvedValue(respuesta('{"ok":true}'));
      const provider = createProvider();

      await provider.generate('prompt', 512);

      expect(provider.__usage.record).not.toHaveBeenCalled();
    });
  });

  // ─── Chat en streaming ───────────────────────────────────────────────────────

  describe('streamChat', () => {
    const context = { userId: 'u1', category: 'CHATBOT' as const };

    /** Stream de Anthropic: eventos content_block_delta y finalMessage() con el consumo. */
    const haikuStream = (texts: string[], error?: Error) => ({
      [Symbol.asyncIterator]: async function* () {
        for (const t of texts) {
          yield { type: 'content_block_delta', delta: { type: 'text_delta', text: t } };
        }
        if (error) throw error;
      },
      finalMessage: () => Promise.resolve({ usage: { input_tokens: 320, output_tokens: 85 } }),
    });

    const input = {
      system: 'Eres el tutor',
      messages: [
        { role: 'user' as const, text: 'Pregunta anterior' },
        { role: 'assistant' as const, text: 'Respuesta anterior' },
        {
          role: 'user' as const,
          text: '¿Qué ves?',
          image: { mimeType: 'image/jpeg', base64: 'QUJD' },
        },
      ],
      maxTokens: 1024,
      context,
    };

    const collect = async (it: AsyncIterable<string>, out: string[] = []) => {
      for await (const c of it) out.push(c);
      return out;
    };

    it('emite los trozos en orden y registra el consumo', async () => {
      mockAnthropicStream.mockReturnValue(haikuStream(['Hola', ' mundo']));
      const provider = createProvider();

      expect(await collect(provider.streamChat(input))).toEqual(['Hola', ' mundo']);
      expect(provider.__usage.record).toHaveBeenCalledWith(context, {
        provider: 'haiku',
        model: MODEL,
        inputTokens: 320,
        outputTokens: 85,
      });
    });

    it('pasa el system prompt y la foto como bloque image antes del texto', async () => {
      mockAnthropicStream.mockReturnValue(haikuStream(['ok']));

      await collect(createProvider().streamChat(input));

      const [params] = mockAnthropicStream.mock.calls[0];
      expect(params.system).toBe('Eres el tutor');
      expect(params.max_tokens).toBe(1024);
      expect(params.messages).toEqual([
        { role: 'user', content: 'Pregunta anterior' },
        { role: 'assistant', content: 'Respuesta anterior' },
        {
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: 'QUJD' } },
            { type: 'text', text: '¿Qué ves?' },
          ],
        },
      ]);
    });

    it('un fallo a media respuesta sube al caller tras lo ya emitido', async () => {
      mockAnthropicStream.mockReturnValue(haikuStream(['Hola'], new Error('conexión cortada')));
      const received: string[] = [];

      await expect(collect(createProvider().streamChat(input), received)).rejects.toThrow(
        'conexión cortada',
      );
      expect(received).toEqual(['Hola']);
    });

    it('normaliza el historial: quita turnos de asistente al principio y funde turnos seguidos del mismo rol', async () => {
      // La ventana de 10 mensajes puede empezar por una respuesta, y un envío
      // que falló deja dos preguntas seguidas. La API exige empezar por user y
      // alternar.
      mockAnthropicStream.mockReturnValue(haikuStream(['ok']));

      await collect(
        createProvider().streamChat({
          ...input,
          messages: [
            { role: 'assistant', text: 'huérfana' },
            { role: 'user', text: 'uno' },
            { role: 'user', text: 'dos' },
            { role: 'assistant', text: 'resp' },
            { role: 'user', text: 'tres' },
          ],
        }),
      );

      expect(mockAnthropicStream.mock.calls[0][0].messages).toEqual([
        { role: 'user', content: 'uno\n\ndos' },
        { role: 'assistant', content: 'resp' },
        { role: 'user', content: 'tres' },
      ]);
    });
  });
});
