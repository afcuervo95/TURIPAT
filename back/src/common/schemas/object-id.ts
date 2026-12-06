import { mongo } from 'mongoose';
import { z } from 'zod';

/**
 * `ObjectId` recibido como string hexadecimal de 24 caracteres.
 * Se valida pero se conserva como string: así `req.params` mantiene el tipo que
 * declara Express y la conversión explícita (`toObjectId`) queda en el controller.
 */
export const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, 'Debe ser un id válido de 24 caracteres hexadecimales');

/** Parámetro de ruta `:id` estándar. */
export const idParamSchema = z.object({ id: objectIdSchema });

export const toObjectId = (id: string): mongo.ObjectId => new mongo.ObjectId(id);
