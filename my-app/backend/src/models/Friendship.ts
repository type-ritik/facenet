import { IUserResponseDTO } from "./User";

export interface IFriendship {
  id: string;
  follower: string;
  followers: IUserResponseDTO;
  following: string;
  followings: IUserResponseDTO;
  createdAt: Date;
}

// Friendship Request DTO
export type CreateFriendshipDTO = Omit<
  IFriendship,
  "id" | "followers" | "followings" | "createdAt"
>;

// Friendship Response DTO
export type FriendshipResponseDTO = Omit<IFriendship, "follower" | "following">;
