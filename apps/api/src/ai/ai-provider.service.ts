import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AiUsageService, type AiUsageContext } from './ai-usage.service';
import Anthropic, { APIConnectionTimeoutError } from '@anthropic-ai/sdk';

/**
 * Modelo PINNEADO a propósito: un alias móvil cambia de modelo sin que nadie
 * toque el repo, y con él la semántica de los parámetros.
 */
const HAIKU_MODEL = 'claude-haiku-4-5-20251001';

/** Un turno de chat. La foto, si va, viaja antes del texto. */
export interface AiChatMessage {
  role: 'user' | 'assistant';
  text: string;
  image?: { mimeType: string; base64: string };
}

export interface AiChatInput {
  system: string;
  messages: AiChatMessage[];
  maxTokens: number;
  context?: AiUsageContext;
}

/**
 * Única puerta a la IA: Claude, de Anthropic.
 *
 * Hubo un segundo proveedor, Gemini, y se retiró a propósito: sus condiciones
 * prohíben usarlo en apps dirigidas a menores de 18 años, que son los alumnos.
 * La política de privacidad dice que las preguntas y fotos solo van a Anthropic,
 * así que añadir otro proveedor aquí obliga a cambiar antes ese texto.
 *
 * El parseo de JSON queda en el caller.
 */
@Injectable()
export class AiProviderService {
  private readonly logger = new Logger(AiProviderService.name);
  private readonly anthropic?: Anthropic;
  private readonly timeoutMs: number;

  constructor(
    private readonly config: ConfigService,
    private readonly usage: AiUsageService,
  ) {
    const anthropicKey = this.config.get<string>('ANTHROPIC_API_KEY');

    if (anthropicKey) {
      this.anthropic = new Anthropic({ apiKey: anthropicKey });
    }

    // Number() en vez de confiar en la coerción de Joi: el valor puede llegar
    // como string (process.env) o number (ConfigService validado), y así
    // funciona igual en ambos casos.
    this.timeoutMs = Number(this.config.get('AI_TIMEOUT_MS')) || 60000;

    this.logger.log(
      `AI Provider inicializado: anthropic=${!!this.anthropic} (${HAIKU_MODEL}), timeoutMs=${this.timeoutMs}`,
    );
  }

  /**
   * Genera texto a partir de un prompt. Devuelve el contenido crudo
   * (normalmente JSON) que el caller debe parsear.
   */
  async generate(prompt: string, maxTokens: number, context?: AiUsageContext): Promise<string> {
    return this.callHaiku(prompt, maxTokens, context);
  }

  /** Chat en streaming (tutor). Un fallo sube al caller, que pinta su error. */
  async *streamChat(input: AiChatInput): AsyncGenerator<string> {
    yield* this.streamHaiku(input, normalizeTurns(input.messages));
  }

  private async *streamHaiku(
    input: AiChatInput,
    messages: AiChatMessage[],
  ): AsyncGenerator<string> {
    if (!this.anthropic) {
      throw new Error('ANTHROPIC_API_KEY no configurada');
    }

    const anthropicMessages: Anthropic.MessageParam[] = messages.map((m) => ({
      role: m.role,
      content: m.image
        ? [
            {
              type: 'image' as const,
              source: {
                type: 'base64' as const,
                media_type: m.image.mimeType as 'image/jpeg' | 'image/png' | 'image/webp',
                data: m.image.base64,
              },
            },
            { type: 'text' as const, text: m.text },
          ]
        : m.text,
    }));

    this.logger.debug(`Chat con Claude Haiku (maxTokens=${input.maxTokens})`);
    const stream = this.anthropic.messages.stream(
      {
        model: HAIKU_MODEL,
        max_tokens: input.maxTokens,
        system: input.system,
        messages: anthropicMessages,
      },
      { timeout: this.timeoutMs },
    );

    for await (const event of stream) {
      if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
        yield event.delta.text;
      }
    }

    if (input.context) {
      // En su propio try: un fallo al leer el consumo no puede tumbar una
      // respuesta que el alumno ya ha leído entera.
      try {
        const final = await stream.finalMessage();
        void this.usage.record(input.context, {
          provider: 'haiku',
          model: HAIKU_MODEL,
          inputTokens: final.usage.input_tokens,
          outputTokens: final.usage.output_tokens,
        });
      } catch (err) {
        this.logger.warn(`No se pudo leer el consumo de Haiku: ${String(err)}`);
      }
    }
  }

  private async callHaiku(
    prompt: string,
    maxTokens: number,
    context?: AiUsageContext,
  ): Promise<string> {
    if (!this.anthropic) {
      throw new Error('ANTHROPIC_API_KEY no configurada');
    }

    this.logger.debug(
      `Llamando a Claude Haiku (maxTokens=${maxTokens}, timeout=${this.timeoutMs}ms)`,
    );
    let message;
    try {
      message = await this.anthropic.messages.create(
        {
          model: HAIKU_MODEL,
          max_tokens: maxTokens,
          messages: [{ role: 'user', content: prompt }],
        },
        { timeout: this.timeoutMs },
      );
    } catch (error) {
      if (error instanceof APIConnectionTimeoutError) {
        this.logger.error(`Haiku superó el timeout de ${this.timeoutMs}ms sin responder`);
        throw new Error(`Haiku no respondió en ${this.timeoutMs}ms (timeout)`);
      }
      throw error;
    }

    // Cortada a media frase, el JSON es basura: sin esto el fallo salía dos capas
    // más arriba como un error de parseo que no señalaba la causa.
    if (message.stop_reason === 'max_tokens') {
      this.logger.error(`Haiku truncó la respuesta en max_tokens=${maxTokens}`);
      throw new Error(`Haiku devolvió una respuesta truncada: agotó max_tokens=${maxTokens}`);
    }

    const textContent = message.content.find((c) => c.type === 'text');
    if (!textContent || textContent.type !== 'text') {
      throw new Error('Haiku no devolvió contenido de texto');
    }

    if (context) {
      void this.usage.record(context, {
        provider: 'haiku',
        model: HAIKU_MODEL,
        inputTokens: message.usage.input_tokens,
        outputTokens: message.usage.output_tokens,
      });
    }

    return textContent.text;
  }
}

/**
 * La API exige que el primer turno sea del usuario y que los roles
 * alternen. La ventana de historial puede empezar por una respuesta, y un
 * envío que falló deja dos preguntas seguidas: se descartan los turnos de
 * asistente iniciales y se funden los turnos consecutivos del mismo rol
 * (texto unido por línea en blanco; la foto se conserva si alguno la lleva).
 */
function normalizeTurns(messages: AiChatMessage[]): AiChatMessage[] {
  const out: AiChatMessage[] = [];
  for (const m of messages) {
    const last = out[out.length - 1];
    if (!last && m.role === 'assistant') continue;
    if (last && last.role === m.role) {
      out[out.length - 1] = {
        role: m.role,
        text: `${last.text}\n\n${m.text}`,
        image: last.image ?? m.image,
      };
      continue;
    }
    out.push({ ...m });
  }
  return out;
}
