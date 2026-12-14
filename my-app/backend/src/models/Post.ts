import { Category } from "@prisma/client";
import { ImageResponseDTO } from "./Images";
import { PostImageResponseDTO } from "./PostImages";

/**
 * What the public may see about an author. Deliberately NOT the full user row:
 * no email, password hash, OTP, role, etc.
 */
export type PostAuthorDTO = {
  id: string;
  name: string;
  profileImage: ImageResponseDTO | null;
};

export interface IPost {
  id: string;
  title: string;
  content: string;
  authorId: string;
  createdAt: Date;
  likeCount: number | null;
  category: Category | null;
  is_revoked: boolean;
  author: PostAuthorDTO;
  postImages: PostImageResponseDTO[];
}

// ---------------------------------------------------------------- requests

/**
 * Client payload. `authorId` is intentionally absent: it must come from the
 * verified JWT, never from the request body (otherwise anyone can post as anyone).
 */
export type CreatePostRequestDTO = {
  title: string;
  content: string;
  category?: Category | null;
  imageId?: string;
};

/** Partial update payload: every field optional. */
export type EditPostRequestDTO = {
  title?: string;
  content?: string;
  category?: Category | null;
};

/** Repository-level inputs (service adds the trusted identity). */
export type CreatePostDTO = CreatePostRequestDTO & { authorId: string };
export type EditPostDTO = EditPostRequestDTO & { id: string; authorId: string };

// --------------------------------------------------------------- responses

export type PostResponseDTO = Pick<
  IPost,
  "id" | "author" | "category" | "content" | "createdAt" | "postImages" | "likeCount" | "title"
>;

/** Was a structurally identical copy of PostResponseDTO; now a single shape. */
export type PostProfileResponseDTO = PostResponseDTO;

export type CursorPage<T> = {
  posts: T[];
  nextCursor: string | null; // null = no more pages (was typed `string`, but returned null)
};
