import { Prisma } from "@prisma/client";
import {
  CreatePostDTO,
  CursorPage,
  EditPostDTO,
  PostResponseDTO,
} from "../models/Post";
import { BaseRepository } from "./BaseRepository";
import { IPostRepository } from "./IPostRepository";

/**
 * SECURITY: `author: { include: ... }` (original) returns EVERY user column,
 * including the password hash and OTP hash, for every post. Nested relations must
 * use an explicit `select` as well.
 */
const POST_SELECT = {
  id: true,
  title: true,
  content: true,
  likeCount: true,
  category: true,
  createdAt: true,
  author: {
    select: { id: true, name: true, profileImage: true },
  },
  postImages: { include: { image: true } },
} satisfies Prisma.PostSelect;

const DEFAULT_PAGE_SIZE = 10;
const MAX_PAGE_SIZE = 50;

export class PostRepository extends BaseRepository implements IPostRepository {
  /**
   * Single pagination routine shared by feed / author / search (was 3 separate
   * implementations, two of them unpaginated).
   *
   * - Fetches limit+1 rows to know if another page exists. The old
   *   `length === pageSize` check returned a cursor to an EMPTY page whenever the
   *   total was an exact multiple of the page size.
   * - Orders by (createdAt, id): ordering by a random id is not chronological.
   * - Always hides revoked (soft-deleted) posts.
   */
  private async paginate(
    where: Prisma.PostWhereInput,
    cursor: string | undefined,
    limit: number,
  ): Promise<CursorPage<PostResponseDTO>> {
    const take = Math.min(Math.max(limit, 1), MAX_PAGE_SIZE);

    const rows = await this.prisma.post.findMany({
      where: { ...where, is_revoked: false },
      select: POST_SELECT,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: take + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });

    const hasMore = rows.length > take;
    const posts = hasMore ? rows.slice(0, take) : rows;
    return { posts, nextCursor: hasMore ? posts[posts.length - 1].id : null };
  }

  findById(id: string): Promise<PostResponseDTO | null> {
    return this.run("findById", () =>
      // findFirst (not findUnique) so the revoked filter can be part of the query.
      this.prisma.post.findFirst({
        where: { id, is_revoked: false },
        select: POST_SELECT,
      }),
    );
  }

  findPage(
    cursor?: string,
    limit = DEFAULT_PAGE_SIZE,
  ): Promise<CursorPage<PostResponseDTO>> {
    return this.run("findPage", () => this.paginate({}, cursor, limit));
  }

  findByAuthorId(
    authorId: string,
    cursor?: string,
    limit = DEFAULT_PAGE_SIZE,
  ): Promise<CursorPage<PostResponseDTO>> {
    return this.run("findByAuthorId", () =>
      this.paginate({ authorId }, cursor, limit),
    );
  }

  search(
    text: string,
    cursor?: string,
    limit = DEFAULT_PAGE_SIZE,
  ): Promise<CursorPage<PostResponseDTO>> {
    return this.run("search", () =>
      this.paginate(
        {
          OR: [
            { title: { contains: text, mode: "insensitive" } },
            { content: { contains: text, mode: "insensitive" } },
          ],
        },
        cursor,
        limit,
      ),
    );
  }

  create(data: CreatePostDTO): Promise<PostResponseDTO> {
    return this.run("create", () =>
      this.prisma.post.create({
        data: {
          title: data.title,
          content: data.content,
          authorId: data.authorId, // FK violation (unknown author) -> P2003 -> ValidationError
          category: data.category ?? null,
          ...(data.imageId
            ? { postImages: { create: { imageId: data.imageId } } }
            : {}),
        },
        select: POST_SELECT,
      }),
    );
  }

  update(data: EditPostDTO): Promise<PostResponseDTO | null> {
    return this.run("update", () =>
      this.prisma.$transaction(async (tx) => {
        const patch: Prisma.PostUpdateManyMutationInput = {};
        if (data.title !== undefined) patch.title = data.title;
        if (data.content !== undefined) patch.content = data.content;
        if (data.category !== undefined) patch.category = data.category;

        // Ownership is enforced IN the query (BOLA/IDOR fix). The original updated any
        // post by id, whoever was asking. updateMany + count also makes it atomic.
        const { count } = await tx.post.updateMany({
          where: { id: data.id, authorId: data.authorId, is_revoked: false },
          data: patch,
        });
        if (count === 0) return null;

        return tx.post.findUnique({
          where: { id: data.id },
          select: POST_SELECT,
        });
      }),
    );
  }
}
