import type { RequestHandler } from 'express';
import type { ObjectId } from '../../common/db/collection';
import { toObjectId } from '../../common/schemas/object-id';
import { sendSuccess } from '../../common/utils/response';
import type {
  CreateCategoryInput,
  ListCategoriesQuery,
  UpdateCategoryInput,
} from './catalog.schema';
import {
  createCategory,
  listActiveCategories,
  listAllCategories,
  updateCategory,
} from './catalog.service';

export const getCategories: RequestHandler = async (req, res) => {
  sendSuccess(res, await listActiveCategories(req.query as ListCategoriesQuery));
};

export const getAdminCategories: RequestHandler = async (_req, res) => {
  sendSuccess(res, await listAllCategories());
};

export const postCategory: RequestHandler = async (req, res) => {
  const adminId = req.user?.accountId as ObjectId;
  sendSuccess(res, await createCategory(req.body as CreateCategoryInput, adminId), 201);
};

export const patchCategory: RequestHandler<{ id: string }> = async (req, res) => {
  sendSuccess(res, await updateCategory(toObjectId(req.params.id), req.body as UpdateCategoryInput));
};
