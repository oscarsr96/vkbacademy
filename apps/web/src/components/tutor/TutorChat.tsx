import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { TUTOR_DEFAULT_IMAGE_PROMPT, TutorMessageDto, TutorPracticeSuggestion } from '@vkbacademy/shared';
import { chatStream } from '../../api/tutor.api';
import { HISTORY_KEY, useClearHistory, useTutorHistory } from '../../hooks/useTutor';
import { downscaleImage } from '../../utils/downscaleImage';
import Icon from '../ui/Icon';
import TutorMarkdown from './TutorMarkdown';

// ─── Tipos ────────────────────────────────────────────────────────────────────

/** Curso/lección desde donde se pregunta. Lo aporta quien monta el chat. */
export interface TutorContext {
  courseId?: string;
  lessonId?: string;
  courseName?: string;
  schoolYear?: string;
}

interface TutorChatProps {
  context?: TutorContext;
  autoFocus?: boolean;
}

interface LocalMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  hasImage: boolean;
  /** Propuesta de practicar el tema en Estudiar (#141); solo en respuestas vivas. */
  practice?: TutorPracticeSuggestion;
}

/** Foto lista para enviar: el blob reducido y su preview. */
interface Attachment {
  blob: Blob;
  previewUrl: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function toLocalMessage(m: TutorMessageDto): LocalMessage {
  return { id: m.id, role: m.role, content: m.content, hasImage: m.hasImage, practice: m.practice };
}

/** Enlace a Estudiar con el tema ya elegido. */
function practiceUrl(p: TutorPracticeSuggestion): string {
  const params = new URLSearchParams({ courseId: p.courseId, topic: p.title });
  if (p.moduleId) params.set('moduleId', p.moduleId);
  return `/study?${params.toString()}`;
}

// ─── Componente ───────────────────────────────────────────────────────────────

export default function TutorChat({ context, autoFocus = false }: TutorChatProps) {
  const [inputValue, setInputValue] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [attachment, setAttachment] = useState<Attachment | null>(null);
  const [isPreparingImage, setIsPreparingImage] = useState(false);
  const [attachError, setAttachError] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  // ─── Historial ──────────────────────────────────────────────────────────────

  // La caché de React Query es la única fuente de verdad del hilo: enviar y
  // limpiar escriben aquí, nunca en estado local. Así cualquier instancia de
  // TutorChat montada a la vez ve lo mismo (lo aprendimos cuando convivían la
  // burbuja flotante y esta página).
  const { data: history } = useTutorHistory();
  const { mutate: clearHistory, isPending: isClearing } = useClearHistory();
  const messages: LocalMessage[] = (history ?? []).map(toLocalMessage);

  // ─── Auto-scroll al último mensaje ─────────────────────────────────────────

  // Por número de mensajes y no por `messages`, que es un array nuevo en cada
  // pulsación: bajaría el hilo a quien ha subido a releer mientras escribe.
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, streamingText]);

  // ─── Foco al montar ─────────────────────────────────────────────────────────

  useEffect(() => {
    if (autoFocus) {
      const t = setTimeout(() => inputRef.current?.focus(), 50);
      return () => clearTimeout(t);
    }
  }, [autoFocus]);

  // ─── Foto ───────────────────────────────────────────────────────────────────

  // Espejo en ref del adjunto actual: si el componente se desmonta con una
  // foto pendiente de enviar, el cleanup de abajo necesita el valor vigente
  // sin depender del cierre de un useEffect que ya no se re-ejecutará.
  const attachmentRef = useRef<Attachment | null>(null);

  function releaseAttachment(att: Attachment | null) {
    if (att) URL.revokeObjectURL(att.previewUrl);
  }

  useEffect(() => {
    return () => releaseAttachment(attachmentRef.current);
  }, []);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    // Permite volver a elegir el mismo fichero tras quitarlo
    e.target.value = '';
    if (!file) return;

    setAttachError(null);
    setIsPreparingImage(true);
    try {
      const blob = await downscaleImage(file);
      releaseAttachment(attachmentRef.current);
      const next = { blob, previewUrl: URL.createObjectURL(blob) };
      attachmentRef.current = next;
      setAttachment(next);
    } catch {
      setAttachError('No se pudo leer la foto. Prueba con otra.');
    } finally {
      setIsPreparingImage(false);
    }
  }

  function handleRemoveAttachment() {
    releaseAttachment(attachmentRef.current);
    attachmentRef.current = null;
    setAttachment(null);
  }

  // ─── Enviar mensaje ─────────────────────────────────────────────────────────

  const canSend =
    !isStreaming && !isPreparingImage && (inputValue.trim() !== '' || attachment !== null);

  /**
   * Añade un mensaje a la caché de React Query, la única fuente de verdad del
   * hilo: así lo ve al instante cualquier otra instancia de TutorChat montada.
   */
  function appendToHistory(msg: LocalMessage) {
    const dto: TutorMessageDto = {
      id: msg.id,
      role: msg.role,
      content: msg.content,
      hasImage: msg.hasImage,
      courseId: null,
      lessonId: null,
      createdAt: new Date().toISOString(),
      ...(msg.practice ? { practice: msg.practice } : {}),
    };
    queryClient.setQueryData<TutorMessageDto[]>(HISTORY_KEY, (prev) => [...(prev ?? []), dto]);
  }

  async function handleSend() {
    if (!canSend) return;
    const text = inputValue.trim();
    const image = attachmentRef.current?.blob;

    const userMsg: LocalMessage = {
      id: `local-${Date.now()}`,
      role: 'user',
      // Mismo texto por defecto que pone el servidor cuando solo va la foto
      content: text || TUTOR_DEFAULT_IMAGE_PROMPT,
      hasImage: Boolean(image),
    };
    appendToHistory(userMsg);
    setInputValue('');
    releaseAttachment(attachmentRef.current);
    attachmentRef.current = null;
    setAttachment(null);
    setIsStreaming(true);
    setStreamingText('');

    try {
      const response = await chatStream(
        {
          message: text || undefined,
          courseId: context?.courseId,
          lessonId: context?.lessonId,
          courseName: context?.courseName,
          schoolYear: context?.schoolYear,
        },
        image,
      );

      if (!response.ok || !response.body) {
        // Un 429 es cupo agotado, no un fallo de red: decirle "comprueba tu
        // conexión" a quien ha gastado sus preguntas del día es mentirle.
        const motivo = await response
          .json()
          .then((body: { message?: string }) => body.message)
          .catch(() => undefined);
        throw new Error(motivo ?? 'Error en la respuesta del servidor');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let accumulated = '';
      let finished = false;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          try {
            const data = JSON.parse(line.slice(6)) as {
              text?: string;
              done?: boolean;
              practice?: TutorPracticeSuggestion;
              error?: string;
            };

            if (data.text) {
              accumulated += data.text;
              setStreamingText(accumulated);
            }

            if (data.done) {
              finished = true;
              appendToHistory({
                id: `assistant-${Date.now()}`,
                role: 'assistant',
                content: accumulated,
                hasImage: false,
                practice: data.practice,
              });
              setStreamingText('');
              setIsStreaming(false);
            }

            if (data.error) {
              finished = true;
              appendToHistory({
                id: `error-${Date.now()}`,
                role: 'assistant',
                content: '❌ Lo siento, ha ocurrido un error. Inténtalo de nuevo.',
                hasImage: false,
              });
              setStreamingText('');
              setIsStreaming(false);
            }
          } catch {
            // ignorar líneas mal formadas
          }
        }
      }

      // Conexión cerrada sin `done` ni `error`: se conserva lo que llegó y se
      // libera el chat, que si no se quedaba bloqueado hasta recargar.
      if (!finished) {
        const aviso = 'La respuesta se ha cortado. Vuelve a preguntar.';
        appendToHistory({
          id: `error-${Date.now()}`,
          role: 'assistant',
          content: accumulated ? `${accumulated}\n\n*${aviso}*` : aviso,
          hasImage: false,
        });
        setStreamingText('');
        setIsStreaming(false);
      }
    } catch (err) {
      console.error('Tutor stream error:', err);
      const motivo = err instanceof Error ? err.message : '';
      appendToHistory({
        id: `error-${Date.now()}`,
        role: 'assistant',
        content:
          motivo.includes('preguntas') || motivo.includes('foto')
            ? `⏳ ${motivo}`
            : '❌ No pude conectar con el tutor. Comprueba tu conexión.',
        hasImage: false,
      });
      setStreamingText('');
      setIsStreaming(false);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSend();
    }
  }

  function handleClearHistory() {
    // useClearHistory ya deja la caché en [] al terminar; no hay estado local
    // propio que limpiar.
    clearHistory();
  }

  // ─── Render ─────────────────────────────────────────────────────────────────

  return (
    <div style={styles.root}>
      {/* Mensajes */}
      <div style={styles.messages}>
        {messages.length === 0 && !isStreaming && (
          <div style={styles.emptyState}>
            <div style={styles.emptyIcon}>🎓</div>
            <p style={styles.emptyText}>
              ¡Hola! Soy tu tutor virtual de VKB Academy. Pregúntame cualquier duda o súbeme la foto
              de un ejercicio.
            </p>
          </div>
        )}

        {messages.map((msg) => (
          <div
            key={msg.id}
            style={{
              ...styles.bubble,
              ...(msg.role === 'user' ? styles.bubbleUser : styles.bubbleAssistant),
            }}
          >
            {msg.hasImage && <span style={styles.imageChip}>📷 Foto adjunta</span>}
            {msg.role === 'assistant' ? (
              <TutorMarkdown>{msg.content}</TutorMarkdown>
            ) : (
              <span style={styles.bubbleText}>{msg.content}</span>
            )}
            {msg.practice && (
              <button
                type="button"
                onClick={() => navigate(practiceUrl(msg.practice as TutorPracticeSuggestion))}
                style={styles.practiceChip}
                title={`Generar ejercicios de ${msg.practice.title} en Estudiar`}
              >
                📝 Practicar: {msg.practice.title}
              </button>
            )}
          </div>
        ))}

        {isStreaming && streamingText && (
          <div style={{ ...styles.bubble, ...styles.bubbleAssistant }}>
            <TutorMarkdown>{streamingText}</TutorMarkdown>
            <span style={styles.cursor}>▌</span>
          </div>
        )}

        {isStreaming && !streamingText && (
          <div style={{ ...styles.bubble, ...styles.bubbleAssistant }}>
            <span style={styles.typingDots}>···</span>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Foto pendiente de enviar */}
      {attachment && (
        <div style={styles.attachmentRow}>
          <img src={attachment.previewUrl} alt="Foto adjunta" style={styles.thumb} />
          <button
            type="button"
            onClick={handleRemoveAttachment}
            style={styles.removeBtn}
            aria-label="Quitar foto"
            disabled={isStreaming}
          >
            <Icon name="close" size={14} />
            Quitar
          </button>
        </div>
      )}
      {attachError && <div style={styles.attachError}>{attachError}</div>}

      {/* Input */}
      <div style={styles.inputArea}>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          // Sin `capture`: en móvil el sistema ofrece cámara o galería, así
          // sirve también una captura de pantalla o una foto ya hecha.
          onChange={(e) => void handleFileChange(e)}
          style={{ display: 'none' }}
          aria-label="Adjuntar foto"
          disabled={isStreaming}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={isStreaming || isPreparingImage}
          style={styles.cameraBtn}
          title="Adjuntar foto de un ejercicio"
          aria-label="Abrir selector de foto"
        >
          <Icon name="camera" size={18} />
        </button>
        <textarea
          ref={inputRef}
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Escribe tu pregunta..."
          disabled={isStreaming}
          rows={2}
          className="tutor-textarea"
          style={{ ...styles.textarea, ...(isStreaming ? styles.textareaDisabled : {}) }}
        />
        <button
          type="button"
          onClick={() => void handleSend()}
          disabled={!canSend}
          style={{ ...styles.sendBtn, ...(!canSend ? styles.sendBtnDisabled : {}) }}
          aria-label="Enviar"
        >
          ▶
        </button>
      </div>

      {/* Limpiar historial */}
      <div style={styles.footer}>
        <button
          type="button"
          onClick={handleClearHistory}
          disabled={isClearing || isStreaming || messages.length === 0}
          style={styles.clearBtn}
        >
          🗑 Limpiar historial
        </button>
      </div>
    </div>
  );
}

// ─── Estilos ──────────────────────────────────────────────────────────────────

const styles: Record<string, React.CSSProperties> = {
  root: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    minHeight: 0,
  },
  messages: {
    flex: 1,
    overflowY: 'auto',
    padding: '12px 14px',
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  emptyState: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    height: '100%',
    gap: 12,
    padding: '0 16px',
  },
  emptyIcon: { fontSize: '2.5rem' },
  emptyText: {
    color: 'var(--color-text-muted)',
    textAlign: 'center',
    fontSize: '0.875rem',
    lineHeight: 1.5,
    margin: 0,
  },
  bubble: {
    maxWidth: '85%',
    padding: '8px 12px',
    borderRadius: 12,
    fontSize: '0.875rem',
    lineHeight: 1.5,
    wordBreak: 'break-word',
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
  },
  bubbleUser: {
    alignSelf: 'flex-end',
    background: 'var(--gradient-orange)',
    color: 'var(--brand-contrast)',
    borderBottomRightRadius: 4,
  },
  bubbleAssistant: {
    alignSelf: 'flex-start',
    background: 'var(--color-bg)',
    border: '1px solid var(--color-border)',
    color: 'var(--color-text)',
    borderBottomLeftRadius: 4,
  },
  bubbleText: { whiteSpace: 'pre-wrap' },
  imageChip: {
    fontSize: '0.75rem',
    opacity: 0.85,
    fontWeight: 600,
  },
  practiceChip: {
    alignSelf: 'flex-start',
    marginTop: 6,
    background: 'var(--gradient-orange)',
    color: 'var(--brand-contrast)',
    border: 'none',
    borderRadius: 999,
    padding: '6px 12px',
    fontSize: '0.8125rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  cursor: {
    display: 'inline-block',
    animation: 'tutorBlink 0.8s step-end infinite',
    marginLeft: 1,
    color: 'var(--brand)',
  },
  typingDots: {
    color: 'var(--color-text-muted)',
    fontSize: '1.25rem',
    letterSpacing: 4,
    animation: 'tutorBlink 1s step-end infinite',
  },
  attachmentRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '6px 14px',
    borderTop: '1px solid var(--color-border)',
    flexShrink: 0,
  },
  thumb: {
    width: 56,
    height: 56,
    objectFit: 'cover',
    borderRadius: 8,
    border: '1px solid var(--color-border)',
  },
  removeBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    background: 'transparent',
    border: '1px solid var(--color-border)',
    color: 'var(--color-text-muted)',
    borderRadius: 8,
    padding: '4px 8px',
    fontSize: '0.75rem',
    cursor: 'pointer',
  },
  attachError: {
    color: '#ff8a80',
    fontSize: '0.75rem',
    padding: '4px 14px',
  },
  inputArea: {
    display: 'flex',
    gap: 8,
    padding: '8px 14px',
    borderTop: '1px solid var(--color-border)',
    flexShrink: 0,
  },
  cameraBtn: {
    width: 40,
    height: 40,
    alignSelf: 'flex-end',
    borderRadius: 10,
    background: 'var(--color-surface)',
    border: '1.5px solid var(--color-border)',
    color: 'var(--color-text-muted)',
    cursor: 'pointer',
    flexShrink: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  textarea: {
    flex: 1,
    background: 'var(--color-surface)',
    border: '1.5px solid var(--color-border)',
    borderRadius: 10,
    color: 'var(--color-text)',
    fontSize: '0.875rem',
    padding: '8px 10px',
    resize: 'none',
    outline: 'none',
    fontFamily: 'inherit',
    lineHeight: 1.4,
    transition: 'border-color 0.15s',
  },
  textareaDisabled: { opacity: 0.5, cursor: 'not-allowed' },
  sendBtn: {
    width: 40,
    height: 40,
    alignSelf: 'flex-end',
    borderRadius: 10,
    background: 'var(--gradient-orange)',
    border: 'none',
    color: 'var(--brand-contrast)',
    fontSize: '0.875rem',
    cursor: 'pointer',
    flexShrink: 0,
    transition: 'opacity 0.15s',
  },
  sendBtnDisabled: { opacity: 0.35, cursor: 'not-allowed' },
  footer: { padding: '4px 14px 10px', flexShrink: 0 },
  clearBtn: {
    background: 'transparent',
    border: 'none',
    color: 'var(--color-text-muted)',
    opacity: 0.8,
    cursor: 'pointer',
    fontSize: '0.75rem',
    padding: '2px 4px',
    borderRadius: 4,
    transition: 'color 0.15s',
  },
};
