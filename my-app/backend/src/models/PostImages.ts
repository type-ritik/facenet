import { ImageResponseDTO } from "./Images";
import { IPost } from "./Post";

export interface IPostImages {
  id: string;
  imageId: string;
  postId: string;
  postedAt: Date;
  post: IPost;
  image: ImageResponseDTO;
}

// PostImages Response DTO
export type PostImageResponseDTO = Pick<IPostImages, "id" | "image">;
