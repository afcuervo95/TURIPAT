import type { RequestHandler } from 'express';
import type { ObjectId } from '../../common/db/collection';
import { AppError } from '../../common/errors/app-error';
import { toObjectId } from '../../common/schemas/object-id';
import { sendSuccess } from '../../common/utils/response';
import type {
  CreateBusinessPlaceInput,
  CreateHeritageSiteInput,
  DeletePlacePhotoInput,
  ListHeritageSitesQuery,
  ReorderPlacePhotosInput,
  UpdateBusinessPlaceInput,
  UpdateHeritageSiteInput,
} from './places.schema';
import {
  addHeritageSitePhoto,
  addOwnPlacePhoto,
  buildOwnPlaceQrPng,
  buildOwnPlaceQrPoster,
  createHeritageSite,
  createOwnPlace,
  deleteHeritageSite,
  getHeritageSite,
  getOwnPlace,
  getPlacePublic,
  listHeritageSites,
  listPlaces,
  publishHeritageSite,
  regenerateOwnPlaceQr,
  removeHeritageSitePhoto,
  removeOwnPlacePhoto,
  reorderHeritageSitePhotos,
  reorderOwnPlacePhotos,
  resolveQrRedirect,
  unpublishHeritageSite,
  updateHeritageSite,
  updateOwnPlace,
} from './places.service';
import type { ListPlacesQuery } from './places.schema';

type IdParams = { id: string };

export const postHeritageSite: RequestHandler = async (req, res) => {
  const adminId = req.user?.accountId as ObjectId;
  sendSuccess(res, await createHeritageSite(req.body as CreateHeritageSiteInput, adminId), 201);
};

/** El local es del comerciante que hace la petición: el id sale de la sesión. */
export const postOwnPlace: RequestHandler = async (req, res) => {
  const accountId = req.user?.accountId as ObjectId;
  sendSuccess(res, await createOwnPlace(req.body as CreateBusinessPlaceInput, accountId), 201);
};

export const getOwnPlaceHandler: RequestHandler = async (req, res) => {
  sendSuccess(res, await getOwnPlace(req.user?.accountId as ObjectId));
};

export const patchOwnPlace: RequestHandler = async (req, res) => {
  const accountId = req.user?.accountId as ObjectId;
  sendSuccess(res, await updateOwnPlace(accountId, req.body as UpdateBusinessPlaceInput));
};

export const getHeritageSites: RequestHandler = async (req, res) => {
  const query = req.query as unknown as ListHeritageSitesQuery;
  sendSuccess(res, await listHeritageSites(query, { page: query.page, limit: query.limit }));
};

export const getHeritageSiteById: RequestHandler<IdParams> = async (req, res) => {
  sendSuccess(res, await getHeritageSite(toObjectId(req.params.id)));
};

export const patchHeritageSite: RequestHandler<IdParams> = async (req, res) => {
  sendSuccess(
    res,
    await updateHeritageSite(toObjectId(req.params.id), req.body as UpdateHeritageSiteInput),
  );
};

export const publishHeritageSiteById: RequestHandler<IdParams> = async (req, res) => {
  sendSuccess(res, await publishHeritageSite(toObjectId(req.params.id)));
};

export const unpublishHeritageSiteById: RequestHandler<IdParams> = async (req, res) => {
  sendSuccess(res, await unpublishHeritageSite(toObjectId(req.params.id)));
};

export const deleteHeritageSiteById: RequestHandler<IdParams> = async (req, res) => {
  await deleteHeritageSite(toObjectId(req.params.id));
  res.status(204).send();
};

/** Igual que la foto del local: `multipart/form-data` con el campo `photo`, ya validado por multer. */
export const postHeritageSitePhoto: RequestHandler<IdParams> = async (req, res) => {
  const file = req.file;
  if (!file) {
    throw AppError.badRequest('Envía una foto en el campo "photo"');
  }
  sendSuccess(res, await addHeritageSitePhoto(toObjectId(req.params.id), file.buffer));
};

export const deleteHeritageSitePhoto: RequestHandler<IdParams> = async (req, res) => {
  sendSuccess(
    res,
    await removeHeritageSitePhoto(toObjectId(req.params.id), req.body as DeletePlacePhotoInput),
  );
};

export const putHeritageSitePhotosOrder: RequestHandler<IdParams> = async (req, res) => {
  sendSuccess(
    res,
    await reorderHeritageSitePhotos(toObjectId(req.params.id), req.body as ReorderPlacePhotosInput),
  );
};

/**
 * La foto llega en `multipart/form-data` como único campo `photo`; multer ya la dejó
 * en memoria y rechazó las de más de 5 MB antes de llegar acá.
 */
export const postOwnPlacePhoto: RequestHandler = async (req, res) => {
  const file = req.file;
  if (!file) {
    throw AppError.badRequest('Envía una foto en el campo "photo"');
  }
  const accountId = req.user?.accountId as ObjectId;
  sendSuccess(res, await addOwnPlacePhoto(accountId, file.buffer), 200);
};

export const deleteOwnPlacePhoto: RequestHandler = async (req, res) => {
  const accountId = req.user?.accountId as ObjectId;
  sendSuccess(res, await removeOwnPlacePhoto(accountId, req.body as DeletePlacePhotoInput), 200);
};

export const putOwnPlacePhotosOrder: RequestHandler = async (req, res) => {
  const accountId = req.user?.accountId as ObjectId;
  sendSuccess(res, await reorderOwnPlacePhotos(accountId, req.body as ReorderPlacePhotosInput), 200);
};

/**
 * Listado público (T01 «Cerca de ti»). Sin lógica de negocio: `req.query` ya llega
 * validado por validate(). Al ser async, Express 5 propaga cualquier rechazo al
 * errorHandler sin try/catch.
 */
export const getPlaces: RequestHandler = async (req, res) => {
  const input = req.query as unknown as ListPlacesQuery;
  sendSuccess(res, await listPlaces(input));
};

/**
 * Ficha pública de un lugar (mockup 10 · T07). Cualquiera la consulta, sin sesión:
 * `req.params.id` ya llegó validado (`idParamSchema`) y la conversión queda acá,
 * como en el resto del módulo.
 */
export const getPlaceById: RequestHandler<IdParams> = async (req, res) => {
  sendSuccess(res, await getPlacePublic(toObjectId(req.params.id)));
}

/** Redirige el token del QR a la ficha pública. Público: lo escanea cualquiera. */
export const getQrRedirect: RequestHandler<{ token: string }> = async (req, res) => {
  res.redirect(302, await resolveQrRedirect(req.params.token));
};

/** El PNG del QR es binario: no pasa por `sendSuccess`, se escribe el buffer con sus headers. */
export const getOwnPlaceQr: RequestHandler = async (req, res) => {
  const { buffer, placeId } = await buildOwnPlaceQrPng(req.user?.accountId as ObjectId);
  res
    .status(200)
    .setHeader('Content-Type', 'image/png')
    .setHeader('Content-Disposition', `attachment; filename="qr-${placeId}.png"`)
    .send(buffer);
};

/** El cartel PDF también es binario: headers propios, sin `sendSuccess`. */
export const getOwnPlaceQrPoster: RequestHandler = async (req, res) => {
  const { buffer, placeId } = await buildOwnPlaceQrPoster(req.user?.accountId as ObjectId);
  res
    .status(200)
    .setHeader('Content-Type', 'application/pdf')
    .setHeader('Content-Disposition', `attachment; filename="cartel-${placeId}.pdf"`)
    .send(buffer);
};

export const postOwnPlaceQrRegenerate: RequestHandler = async (req, res) => {
  sendSuccess(res, await regenerateOwnPlaceQr(req.user?.accountId as ObjectId));
};
