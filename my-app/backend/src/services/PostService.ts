import { Category } from "@prisma/client";
import { NotFoundError, UnauthorizedError, ValidationError } from "../errors/AppError";
import {
  CreatePostRequestDTO,
  CursorPage,
  EditPostRequestDTO,
  PostResponseDTO,
} from "../models/Post";
import { IPostRepository } from "../repositories/IPostRepository";
import { IUserRepository } from "../repositories/IUserRepository";

const TITLE = { min: 10, max: 150 };
const CONTENT = { min: 10, max: 10_000 };
const SEARCH = { min: 2, max: 100 };
const MAX_CURSOR_LENGTH = 64;
const VALID_CATEGORIES: readonly string[] = Object.values(Category);

export class PostService {
  constructor(
    private readonly postRepository: IPostRepository,
    private readonly userRepository: IUserRepository,
  ) {}

  // --------------------------------------------------------------- validation

  private cleanText(label: string, value: unknown, { min, max }: { min: number; max: number }): string {
    if (typeof value !== "string") throw new ValidationError(`${label} is required.`);
    const text = value.trim();
    if (text.length < min) throw new ValidationError(`${label} must be at least ${min} characters long.`);
    if (text.length > max) throw new ValidationError(`${label} must be at most ${max} characters long.`);
    return text;
  }

  private cleanCategory(value: unknown): Category | null {
    if (value === null) return null;
    // The old `data.category.length < 1` check could never fail for an enum and crashed on undefined.
    if (typeof value !== "string" || !VALID_CATEGORIES.includes(value)) {
      throw new ValidationError("Invalid category.");
    }
    return value as Category;
  }

  private cleanCursor(cursor: unknown): string | undefined {
    if (cursor === undefined || cursor === null || cursor === "") return undefined;
    if (typeof cursor !== "string" || cursor.length > MAX_CURSOR_LENGTH) {
      throw new ValidationError("Invalid cursor.");
    }
    return cursor;
  }

  private requireIdentity(id: unknown): string {
    if (typeof id !== "string" || id.length === 0) throw new UnauthorizedError("Unauthorized.");
    return id;
  }

  // ------------------------------------------------------------------- writes

  /** `authorId` MUST come from the verified JWT (req.user.id), never from the request body. */
  public async createPost(authorId: string, data: CreatePostRequestDTO): Promise<PostResponseDTO> {
    const verifiedAuthorId = this.requireIdentity(authorId);

    const title = this.cleanText("Title", data.title, TITLE);
    const content = this.cleanText("Content", data.content, CONTENT);
    const category = data.category === undefined ? null : this.cleanCategory(data.category);

    if (data.imageId !== undefined && (typeof data.imageId !== "string" || data.imageId.length === 0)) {
      throw new ValidationError("Invalid image.");
    }
    // TODO: verify the image belongs to `authorId`, otherwise a user can attach someone else's upload.

    // No pre-query for the author: the FK constraint already guarantees it (saves a round trip
    // on every post; the repository maps the violation to a ValidationError).
    return this.postRepository.create({
      authorId: verifiedAuthorId,
      title,
      content,
      category,
      imageId: data.imageId,
    });
  }

  public async updatePost(
    postId: string,
    requesterId: string,
    data: EditPostRequestDTO,
  ): Promise<PostResponseDTO> {
    const userId = this.requireIdentity(requesterId);
    if (typeof postId !== "string" || postId.length === 0) throw new ValidationError("Invalid post id.");

    // Partial update: validate only what was sent (the old code crashed on `undefined.length`).
    const patch: EditPostRequestDTO = {};
    if (data.title !== undefined) patch.title = this.cleanText("Title", data.title, TITLE);
    if (data.content !== undefined) patch.content = this.cleanText("Content", data.content, CONTENT);
    if (data.category !== undefined) patch.category = this.cleanCategory(data.category);

    if (Object.keys(patch).length === 0) throw new ValidationError("Nothing to update.");

    const updated = await this.postRepository.update({ id: postId, authorId: userId, ...patch });

    // Same 404 for "doesn't exist" and "not yours": doesn't reveal which post ids exist.
    if (!updated) throw new NotFoundError("Post not found.");
    return updated;
  }

  // -------------------------------------------------------------------- reads

  public async searchPost(text: string, cursor?: string): Promise<CursorPage<PostResponseDTO>> {
    // Was `return null` for empty input (lying return type, forces null-checks upstream).
    const query = this.cleanText("Search text", text, SEARCH);
    return this.postRepository.search(query, this.cleanCursor(cursor));
  }

  public async retriveEntirePostsOfAuthor(authorId: string, cursor?: string): Promise<CursorPage<PostResponseDTO>> {
    if (typeof authorId !== "string" || authorId.length === 0) throw new ValidationError("Invalid author id.");

    const author = await this.userRepository.findById(authorId);
    if (!author) throw new NotFoundError("Author not found.");

    return await this.postRepository.findByAuthorId(authorId, this.cleanCursor(cursor));
  }

  public async retrivePostByPostId(postId: string): Promise<PostResponseDTO> {
    if (typeof postId !== "string" || postId.length === 0) throw new ValidationError("Invalid post id.");

    const post = await this.postRepository.findById(postId);
    if (!post) throw new NotFoundError("Post not found.");
    return post;
  }

  public async retriveEntirePosts(lastPostId?: string): Promise<CursorPage<PostResponseDTO>> {
    return this.postRepository.findPage(this.cleanCursor(lastPostId));
  }
}
