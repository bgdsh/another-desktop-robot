export type AiErrorContext = Record<string, unknown>;

const MAX_PREVIEW_LENGTH = 1200;

export class AiRequestError extends Error {
  context: AiErrorContext;

  constructor(message: string, context: AiErrorContext = {}, cause?: unknown) {
    super(message);
    this.name = 'AiRequestError';
    this.context = context;
    if (cause !== undefined) {
      (this as Error & { cause?: unknown }).cause = cause;
    }
  }
}

export function createAiRequestError(label: string, message: string, context: AiErrorContext = {}, cause?: unknown) {
  return new AiRequestError(`${label}: ${message}`, context, cause);
}

export function toResponsePreview(text: string) {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (normalized.length <= MAX_PREVIEW_LENGTH) return normalized;
  return `${normalized.slice(0, MAX_PREVIEW_LENGTH)}...`;
}

export function getErrorMessage(error: unknown, fallback: string) {
  if (error instanceof Error && error.message.trim()) return error.message;
  if (typeof error === 'string' && error.trim()) return error;
  return fallback;
}

export function formatErrorDetails(error: unknown) {
  if (error instanceof AiRequestError) {
    return [
      error.message,
      `context: ${safeStringify(error.context)}`,
      formatCause(error),
      error.stack ? `stack: ${error.stack}` : '',
    ]
      .filter(Boolean)
      .join('\n');
  }

  if (error instanceof Error) {
    return [error.message, formatCause(error), error.stack ? `stack: ${error.stack}` : ''].filter(Boolean).join('\n');
  }

  return safeStringify(error);
}

export function logAiError(scope: string, error: unknown, context: AiErrorContext = {}) {
  console.error(`[AI error] ${scope}`, {
    context,
    details: formatErrorDetails(error),
  });
}

function formatCause(error: Error) {
  const cause = (error as Error & { cause?: unknown }).cause;
  if (cause === undefined) return '';
  if (cause instanceof Error) return `cause: ${cause.name}: ${cause.message}`;
  return `cause: ${safeStringify(cause)}`;
}

function safeStringify(value: unknown) {
  const seen = new WeakSet<object>();
  try {
    return JSON.stringify(
      value,
      (_key, item) => {
        if (typeof item === 'object' && item !== null) {
          if (seen.has(item)) return '[Circular]';
          seen.add(item);
        }
        if (item instanceof Error) {
          return {
            name: item.name,
            message: item.message,
            stack: item.stack,
          };
        }
        return item;
      },
      2,
    );
  } catch {
    return String(value);
  }
}
