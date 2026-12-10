const express = require('express');
const Joi = require('joi');
const { prisma } = require('../config');
const validate = require('../middleware/validate');

const router = express.Router();

const createPostSchema = Joi.object({
  title: Joi.string().min(1).max(200).required(),
  content: Joi.string().allow('', null).optional(),
  published: Joi.boolean().default(false),
  authorId: Joi.number().integer().positive().required(),
  tags: Joi.array().items(Joi.string().trim().min(1)).default([]),
});

const updatePostSchema = Joi.object({
  title: Joi.string().min(1).max(200),
  content: Joi.string().allow('', null),
  published: Joi.boolean(),
  tags: Joi.array().items(Joi.string().trim().min(1)),
}).min(1);

router.get('/', async (req, res, next) => {
  try {
    const { search, published, authorId } = req.query;
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, parseInt(req.query.limit, 10) || 10);
    const skip = (page - 1) * limit;

    const where = {};

    if (search && String(search).trim() !== '') {
      where.title = {
        contains: String(search).trim(),
      };
    }

    if (published !== undefined && published !== '') {
      if (published === 'true' || published === '1') {
        where.published = true;
      } else if (published === 'false' || published === '0') {
        where.published = false;
      }
    }

    if (authorId !== undefined && authorId !== '') {
      const parsedAuthorId = Number(authorId);
      if (!Number.isNaN(parsedAuthorId)) {
        where.authorId = parsedAuthorId;
      }
    }

    const [posts, total] = await Promise.all([
      prisma.post.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          author: true,
          tags: true,
        },
      }),
      prisma.post.count({ where }),
    ]);

    res.json({
      data: posts,
      meta: {
        total,
        page,
        limit,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: 'Некорректный ID поста' });
    }

    const post = await prisma.post.findUnique({
      where: { id },
      include: {
        author: true,
        tags: true,
      },
    });

    if (!post) {
      return res.status(404).json({ message: 'Пост не найден' });
    }

    res.json(post);
  } catch (err) {
    next(err);
  }
});

router.post('/', validate(createPostSchema), async (req, res, next) => {
  try {
    const { title, content, published, authorId, tags } = req.body;

    const authorExists = await prisma.user.findUnique({ where: { id: authorId } });
    if (!authorExists) {
      return res.status(404).json({ message: `Автор с ID ${authorId} не найден` });
    }

    const uniqueTags = [...new Set(tags.map((t) => t.trim()))];

    const newPost = await prisma.post.create({
      data: {
        title,
        content: content ?? null,
        published,
        authorId,
        tags: {
          connectOrCreate: uniqueTags.map((tagName) => ({
            where: { name: tagName },
            create: { name: tagName },
          })),
        },
      },
      include: {
        author: true,
        tags: true,
      },
    });

    res.status(201).json(newPost);
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', validate(updatePostSchema), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: 'Некорректный ID поста' });
    }

    const { title, content, published, tags } = req.body;
    const dataToUpdate = {};

    if (title !== undefined) dataToUpdate.title = title;
    if (content !== undefined) dataToUpdate.content = content;
    if (published !== undefined) dataToUpdate.published = published;

    if (tags !== undefined) {
      const uniqueTags = [...new Set(tags.map((t) => t.trim()))];
      dataToUpdate.tags = {
        set: [],
        connectOrCreate: uniqueTags.map((tagName) => ({
          where: { name: tagName },
          create: { name: tagName },
        })),
      };
    }

    const updatedPost = await prisma.post.update({
      where: { id },
      data: dataToUpdate,
      include: {
        author: true,
        tags: true,
      },
    });

    res.json(updatedPost);
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: 'Некорректный ID поста' });
    }

    const deletedPost = await prisma.post.delete({
      where: { id },
    });

    res.json({ message: 'Пост успешно удалён', post: deletedPost });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
