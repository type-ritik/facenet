import { PrismaClient } from "@prisma/client";
import { IPostImageRepository } from "./IPostImageRepository";
import { PostImageResponseDTO } from "../models/PostImages";

export class PostImageRepository implements IPostImageRepository {
  constructor(private prisma: PrismaClient) {}

  public async create(
    imageId: string,
    postId: string,
  ): Promise<PostImageResponseDTO> {
    try {
      return await this.prisma.postImages.create({
        data: {
          imageId,
          postId,
        },
        include: {
          image: true
        }
      });
    } catch (error) {
      console.log("Post image database error", error.message);
      throw new Error("❌ Database error");
    }
  }

  public async getById(id: string): Promise<PostImageResponseDTO> {
    try {
      return await this.prisma.postImages.findUnique({
        where: {
          id,
        },
        include: {
          image: true
        }
      });
    } catch (error) {
      console.log("Post image database error", error.message);
      throw new Error("❌ Database error");
    }
  }

  public async getAllById(postId: string): Promise<PostImageResponseDTO[]> {
    try {
      return await this.prisma.postImages.findMany({
        where: {
          postId,
        },
        include: {
          image: true
        }
      });
    } catch (error) {
      console.log("Post image database error", error.message);
      throw new Error("❌ Database error");
    }
  }
}
