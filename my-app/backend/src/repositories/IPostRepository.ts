import {
  CreatePostDTO,
  CursorPage,
  EditPostDTO,
  PostResponseDTO,
} from "../models/Post";

/**
 * One name per capability. The old interface declared create() twice, had both
 * update() and edit(), findByText() and fetchPostByText(), and the class didn't
 * implement half of it.
 */
export interface IPostRepository {
  // ---- Reads (never return revoked posts) ----
  findById(id: string): Promise<PostResponseDTO | null>;
  findPage(cursor?: string, limit?: number): Promise<CursorPage<PostResponseDTO>>;
  findByAuthorId(authorId: string, cursor?: string, limit?: number): Promise<CursorPage<PostResponseDTO>>;
  /** Searches title and content. */
  search(text: string, cursor?: string, limit?: number): Promise<CursorPage<PostResponseDTO>>;

  // ---- Writes ----
  create(data: CreatePostDTO): Promise<PostResponseDTO>;
  /** Updates only if `authorId` owns the post. Returns null when not found / not owner / revoked. */
  update(data: EditPostDTO): Promise<PostResponseDTO | null>;
}
