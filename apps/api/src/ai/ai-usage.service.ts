import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AiUsageCategory } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/** Contexto de atribución que viaja con cada llamada a la IA. */
export interface AiUsageContext {
  userId: string;
  category: AiUsageCategory;
}

/** Consumo devuelto por el proveedor tras una llamada. */
export interface AiCallUsage {
  provider: 'haiku';
  model: string;
  inputTokens: number;
  outputTokens: number;
}

/** Precio en dólares por millón de tokens. */
interface ProviderPrice {
  inputPerMillionUsd: number;
  outputPerMillionUsd: number;
}

/**
 * Tarifa por defecto de Haiku 4.5, la de lista de Anthropic: $1 entrada / $5
 * salida por millón. Se ajusta por entorno sin tocar código. Las filas antiguas
 * de `AiUsage` con provider "gemini" ya llevan su coste calculado.
 */
const DEFAULT_PRICE: ProviderPrice = { inputPerMillionUsd: 1, outputPerMillionUsd: 5 };

const MICRO_USD = 1_000_000;

@Injectable()
export class AiUsageService {
  private readonly logger = new Logger(AiUsageService.name);
  private readonly price: ProviderPrice;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {
    this.price = {
      inputPerMillionUsd: this.rate('AI_PRICE_HAIKU_INPUT_USD', DEFAULT_PRICE.inputPerMillionUsd),
      outputPerMillionUsd: this.rate('AI_PRICE_HAIKU_OUTPUT_USD', DEFAULT_PRICE.outputPerMillionUsd),
    };
  }

  private rate(key: string, fallback: number): number {
    const raw = this.config.get(key);
    const parsed = Number(raw);
    return raw === undefined || raw === '' || Number.isNaN(parsed) ? fallback : parsed;
  }

  /** Coste estimado en microdólares (entero) de una llamada. */
  estimateMicroUsd(usage: AiCallUsage): number {
    const usd =
      (usage.inputTokens / 1_000_000) * this.price.inputPerMillionUsd +
      (usage.outputTokens / 1_000_000) * this.price.outputPerMillionUsd;
    return Math.round(usd * MICRO_USD);
  }

  /**
   * Registra el consumo de una llamada. Nunca lanza: la contabilidad no puede
   * tumbar una generación que el alumno ya está esperando — mismo criterio que
   * `checkAndAward`. Si falla, queda en el log y se pierde ese registro.
   */
  async record(context: AiUsageContext, usage: AiCallUsage): Promise<void> {
    try {
      const membership = await this.prisma.academyMember.findFirst({
        where: { userId: context.userId },
        orderBy: { createdAt: 'asc' },
        select: { academyId: true },
      });

      await this.prisma.aiUsage.create({
        data: {
          userId: context.userId,
          academyId: membership?.academyId ?? null,
          category: context.category,
          provider: usage.provider,
          model: usage.model,
          inputTokens: usage.inputTokens,
          outputTokens: usage.outputTokens,
          costMicroUsd: this.estimateMicroUsd(usage),
        },
      });
    } catch (err) {
      this.logger.error(`No se pudo registrar el consumo de IA de userId=${context.userId}`, err);
    }
  }
}
