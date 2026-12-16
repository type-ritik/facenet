import { IPostImages } from "./PostImages";
import { IUserResponseDTO } from "./User";

export interface IImages {
  id: string;
  url: string;
  uploadedAt: Date;
  userId: string;
  user: IUserResponseDTO;
  postImages: IPostImages;
}


// Image Response DTO
export type ImageResponseDTO = Pick<IImages, "id" | "url" | "uploadedAt">;
