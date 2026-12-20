// File: backend/src/resolvers/index.js
import { GraphQLError } from "graphql/error";
import { presenceService } from "../services/presenceService";
import { GraphQLContext } from "../types/context";

export const resolvers = {
  User: {
    status: async ({ id }) => {
      return (await presenceService.isUserOnline(id)) ? "online" : "offline";
    },
  },
  Query: {
    // User Query
    requestForPasswordReset: async (
      parent: null,
      inputs: null,
      { user, services }: GraphQLContext,
    ) => {
      if (!user.id)
        throw new GraphQLError("Authentication required", {
          extensions: { code: "UNAUTHENTICATED" },
        });
      return services.user.requestForPasswordReset(user.id);
    },

    getAllUserData: async (
      parent: null,
      inputs: null,
      { user, services }: GraphQLContext,
    ) => {
      if (!user.id)
        throw new GraphQLError("Authentication required", {
          extensions: { code: "UNAUTHENTICATED" },
        });
      return services.user.retriveProfile(user.id);
    },

    searchUser: async (
      parent: null,
      { name },
      { user, services }: GraphQLContext,
    ) => {
      if (!user.id)
        throw new GraphQLError("Authentication required", {
          extensions: { code: "UNAUTHENTICATED" },
        });
      return services.user.search(name);
    },

    getNewUsers: async (
      parent: null,
      { lastUserId },
      { user, services }: GraphQLContext,
    ) => {
      if (!user.id)
        throw new GraphQLError("Authentication required", {
          extensions: { code: "UNAUTHENTICATED" },
        });

      return services.user.retriveNewUsers(user.id, lastUserId);
    },

    // Post Query
    getPostsByUserId: async (
      parent: null,
      { userId },
      { user, services }: GraphQLContext,
    ) => {
      if (!user.id)
        throw new GraphQLError("Authentication required", {
          extensions: { code: "UNAUTHENTICATED" },
        });

      return await services.post.retriveEntirePostsOfAuthor(userId);
    },

    getPostByPostId: async (
      parent: null,
      { postId },
      { user, services }: GraphQLContext,
    ) => {
      if (!user.id)
        throw new GraphQLError("Authentication required", {
          extensions: { code: "UNAUTHENTICATED" },
        });

      return services.post.retrivePostByPostId(postId);
    },

    searchPost: async (
      parent: null,
      { text },
      { user, services }: GraphQLContext,
    ) => {
      if (!user.id)
        throw new GraphQLError("Authentication required", {
          extensions: { code: "UNAUTHENTICATED" },
        });

      return services.post.searchPost(text);
    },

    fetchMePosts: async (
      parent: null,
      { lastPostId },
      { user, services }: GraphQLContext,
    ) => {
      if (!user.id)
        throw new GraphQLError("Authentication required", {
          extensions: { code: "UNAUTHENTICATED" },
        });

      return services.post.retriveEntirePosts(lastPostId);
    },
    // FRIEND_REQUEST Query
    getFriendRequestsListOfUser: async (
      parent: null,
      inputs: null,
      { user, services }: GraphQLContext,
    ) => {
      if (!user.id)
        throw new GraphQLError("Authentication required", {
          extensions: { code: "UNAUTHENTICATED" },
        });

      return services.friendRequest.fetchFriendRequestsById(user.id);
    },

    getSentFriendRequestListOfUser: async (
      parent: null,
      inputs: null,
      { user, services }: GraphQLContext,
    ) => {
      if (!user.id)
        throw new GraphQLError("Authentication required", {
          extensions: { code: "UNAUTHENTICATED" },
        });

      return services.friendRequest.fetchSentFriendRequestById(user.id);
    },

    searchFriendRequestByName: async (
      parent: null,
      { name },
      { user, services }: GraphQLContext,
    ) => {
      if (!user.id)
        throw new GraphQLError("Authentication required", {
          extensions: { code: "UNAUTHENTICATED" },
        });
      return services.friendRequest.fetchFriendRequestByName(name);
    },

    // FRIENDSHIP Query
    getListOfFollowers: async (
      parent: null,
      input: null,
      { user, services }: GraphQLContext,
    ) => {
      if (!user.id)
        throw new GraphQLError("Authentication required", {
          extensions: { code: "UNAUTHENTICATED" },
        });
      return services.friendship.fetchUserFollowers(user.id);
    },

    getListOfFollowings: async (
      parent: null,
      input: null,
      { user, services }: GraphQLContext,
    ) => {
      if (!user.id)
        throw new GraphQLError("Authentication required", {
          extensions: { code: "UNAUTHENTICATED" },
        });

      return services.friendship.fetchUserFollowings(user.id);
    },

    getFollowersCount: async (
      parent: null,
      input: null,
      { user, services }: GraphQLContext,
    ) => {
      if (!user.id)
        throw new GraphQLError("Authentication required", {
          extensions: { code: "UNAUTHENTICATED" },
        });

      return services.friendship.fetchFollowersCount(user.id);
    },

    getFollowingsCount: async (
      parent: null,
      input: null,
      { user, services }: GraphQLContext,
    ) => {
      if (!user.id)
        throw new GraphQLError("Authentication required", {
          extensions: { code: "UNAUTHENTICATED" },
        });

      return services.friendship.fetchFollowingsCount(user.id);
    },

    // Message Query
    retriveAllMessagesOfChatSpace: async (
      parent: null,
      { chatRoomId },
      { user, services }: GraphQLContext,
    ) => {
      if (!user.id)
        throw new GraphQLError("Authentication required", {
          extensions: { code: "UNAUTHENTICATED" },
        });
      return services.message.fetchAllMessagesOfChatRoom(chatRoomId);
    },

    // ChatRoom Query
    retriveChatFriends: async (
      parent: null,
      input: null,
      { user, services }: GraphQLContext,
    ) => {
      if (!user.id)
        throw new GraphQLError("Authentication required", {
          extensions: { code: "UNAUTHENTICATED" },
        });

      return services.chatRoom.fetchUserChatRoomParticipants(user.id);
    },

    // Participant Query
    retriveAllChatRoomsOfUser: async (
      parent: null,
      input: null,
      { user, services }: GraphQLContext,
    ) => {
      if (!user.id)
        throw new GraphQLError("Authentication required", {
          extensions: { code: "UNAUTHENTICATED" },
        });
      return services.participant.fetchParticipantsRoomOfUser(user.id);
    },

    retriveUserProfileOfRoom: async (
      parent: null,
      { chatRoomId },
      { user, services }: GraphQLContext,
    ) => {
      if (!user.id)
        throw new GraphQLError("Authentication required", {
          extensions: { code: "UNAUTHENTICATED" },
        });
      return services.participant.fetchParticipantData(chatRoomId, user.id);
    },

    searchUserRoom: async (
      parent: null,
      { name },
      { user, services }: GraphQLContext,
    ) => {
      if (!user.id)
        throw new GraphQLError("Authentication required", {
          extensions: { code: "UNAUTHENTICATED" },
        });
      return services.participant.searchParticipant(name);
    },

    // Notification Query
    retriveUserNotifications: async (
      parent: null,
      input: null,
      { user, services }: GraphQLContext,
    ) => {
      if (!user.id)
        throw new GraphQLError("Authentication required", {
          extensions: { code: "UNAUTHENTICATED" },
        });

      return services.notification.getAllNotificationOfUser(user.id);
    },

    searchNotification: async (
      parent: null,
      { type },
      { user, services }: GraphQLContext,
    ) => {
      if (!user.id)
        throw new GraphQLError("Authentication required", {
          extensions: { code: "UNAUTHENTICATED" },
        });

      return services.notification.searchNotification(type);
    },

    // Comment Query
    retriveCommentOf: async (
      parent: null,
      { id },
      { user, services }: GraphQLContext,
    ) => {
      if (!user.id)
        throw new GraphQLError("Authentication required", {
          extensions: { code: "UNAUTHENTICATED" },
        });

      return services.comment.fetchCommentOf(id);
    },

    retriveCommentsOfPost: async (
      parent: null,
      { postId },
      { user, services }: GraphQLContext,
    ) => {
      if (!user.id)
        throw new GraphQLError("Authentication required", {
          extensions: { code: "UNAUTHENTICATED" },
        });

      return services.comment.fetchCommentsOfPost(postId);
    },

    // LikePost Query
    retriveLikesOfPost: async (
      parent: null,
      { postId },
      { user, services }: GraphQLContext,
    ) => {
      if (!user.id)
        throw new GraphQLError("Authentication required", {
          extensions: { code: "UNAUTHENTICATED" },
        });

      return services.likePost.fetchAllLikesOfPost(postId);
    },

    retriveLikePostsByUser: async (
      parent: null,
      input: null,
      { user, services }: GraphQLContext,
    ) => {
      if (!user.id)
        throw new GraphQLError("Authentication required", {
          extensions: { code: "UNAUTHENTICATED" },
        });

      return services.likePost.fetchAllLikeByUser(user.id);
    },

    retriveLikesCountOnPost: async (
      parent: null,
      { postId },
      { user, services }: GraphQLContext,
    ) => {
      if (!user.id)
        throw new GraphQLError("Authentication required", {
          extensions: { code: "UNAUTHENTICATED" },
        });

      return services.likePost.fetchPostLikesCount(postId);
    },

    // Image Query
    retriveImageById: async (
      parent: null,
      { id },
      { user, services }: GraphQLContext,
    ) => {
      if (!user.id)
        throw new GraphQLError("Authentication required", {
          extensions: { code: "UNAUTHENTICATED" },
        });

      return services.image.fetchImageById(id);
    },

    retriveImageListOfUser: async (
      parent: null,
      input: null,
      { user, services }: GraphQLContext,
    ) => {
      if (!user.id)
        throw new GraphQLError("Authentication required", {
          extensions: { code: "UNAUTHENTICATED" },
        });

      return services.image.fetchImagesOfUser(user.id);
    },
  },

  Mutation: {
    // Mutation is like a router for GraphQL
    // And mutation work like POST

    // User Mutation
    loginUpUser: async (
      parent: null,
      { email, password },
      { services, res }: GraphQLContext,
    ) => {
      return services.user.validateUser(email, password, res);
    },

    signUpUser: async (
      parent: null,
      { input },
      { services }: GraphQLContext,
    ) => {
      const { name, email, password } = input;
      return services.user.registerUser(name, email, password);
    },

    refreshToken: async (
      parent: null,
      input: null,
      { req, res, services }: GraphQLContext,
    ) => {
      const token = req.cookies?.refreshToken;
      if (!token) {
        throw new GraphQLError("Refresh token missing", {
          extensions: { code: "UNAUTHENTICATED" },
        });
      }

      try {
        return services.user.verifyingUser(token, res);
      } catch (error) {}
    },

    githubAuth: async (
      parent: null,
      { gitToken },
      { user, services }: GraphQLContext,
    ) => {
      return services.user.github(gitToken);
    },

    googleAuth: async (
      parent: null,
      { googleToken },
      { user, services }: GraphQLContext,
    ) => {
      return services.user.google(googleToken);
    },

    updateProfile: async (
      parent: null,
      { input },
      { user, services }: GraphQLContext,
    ) => {
      if (!user.id)
        throw new GraphQLError("Authentication required", {
          extensions: { code: "UNAUTHENTICATED" },
        });

      return services.user.updateProfile({ ...input, id: user.id });
    },

    updateProfileImage: async (
      parent: null,
      { image },
      { user, services }: GraphQLContext,
    ) => {
      if (!user.id) throw new Error("Unauthorized user");

      return services.user.updateProfileImage(user.id, image);
    },

    codeVerification: async (
      parent: null,
      { email, OTP },
      { services, res }: GraphQLContext,
    ) => {
      return services.user.verifyOTP(email, OTP, res);
    },

    resetPassword: async (
      parent: null,
      { userId, password },
      { services }: GraphQLContext,
    ) => {
      return services.user.resetPassword(userId, password);
    },

    logoutUser: async (
      parent: null,
      input: null,
      { services, res, req }: GraphQLContext,
    ) => {
      const token = req.cookies?.refreshToken;

      if (!token) {
        throw new GraphQLError("Refresh token missing", {
          extensions: { code: "UNAUTHENTICATED" },
        });
      }

      return services.user.logout(token, res);
    },

    // POST Mutation
    createPost: async (
      parent: null,
      { input },
      { user, services }: GraphQLContext,
    ) => {
      if (!user.id)
        throw new GraphQLError("Authentication required", {
          extensions: { code: "UNAUTHENTICATED" },
        });

      return await services.post.createPost(user.id, input);
    },

    editPost: async (
      parent: null,
      { input },
      { user, services }: GraphQLContext,
    ) => {
      if (!user.id)
        throw new GraphQLError("Authentication required", {
          extensions: { code: "UNAUTHENTICATED" },
        });

      return services.post.updatePost(input.id, user.id, input);
    },

    // FRIEND_REQUEST Mutation
    sendFriendRequest: async (
      parent: null,
      { receiverId },
      { user, services }: GraphQLContext,
    ) => {
      if (!user.id) throw new Error("Unauthorized Enity");

      return services.friendRequest.sendFriendRequest({
        receiverId,
        senderId: user.id,
        type: "FRIEND_REQUEST_SENT",
      });
    },

    resolveFriendRequest: async (
      parent: null,
      { requestId, response },
      { user, services }: GraphQLContext,
    ) => {
      if (!user.id)
        throw new GraphQLError("Authentication required", {
          extensions: { code: "UNAUTHENTICATED" },
        });

      return services.friendRequest.interpretFriendRequestResponse(
        requestId,
        response,
      );
    },

    // Messages Mutation
    sendMessage: async (
      parent: null,
      { content, chatRoomId },
      { user, services }: GraphQLContext,
    ) => {
      if (!user.id)
        throw new GraphQLError("Authentication required", {
          extensions: { code: "UNAUTHENTICATED" },
        });
      return services.message.sendMessage(content, user.id, chatRoomId);
    },

    editMessage: async (
      parent: null,
      { id, content, chatRoomId },
      { user, services }: GraphQLContext,
    ) => {
      if (!user.id)
        throw new GraphQLError("Authentication required", {
          extensions: { code: "UNAUTHENTICATED" },
        });
      return services.message.editMessage(id, content, user.id, chatRoomId);
    },

    // ChatRoom Mutation
    createChatSpace: async (
      parent: null,
      { receiverId },
      { user, services }: GraphQLContext,
    ) => {
      if (!user.id)
        throw new GraphQLError("Authentication required", {
          extensions: { code: "UNAUTHENTICATED" },
        });
      return services.chatRoom.createChatRoom(user.id, receiverId);
    },

    // Notification Mutation
    deleteNotification: async (
      parent: null,
      { id },
      { user, services }: GraphQLContext,
    ) => {
      if (!user.id)
        throw new GraphQLError("Authentication required", {
          extensions: { code: "UNAUTHENTICATED" },
        });

      return services.notification.deleteNotification(id);
    },

    // Comment Mutation
    createComment: async (
      parent: null,
      { postId, comment },
      { user, services }: GraphQLContext,
    ) => {
      if (!user.id)
        throw new GraphQLError("Authentication required", {
          extensions: { code: "UNAUTHENTICATED" },
        });

      return services.comment.createComment({
        postId,
        comment,
        authorId: user.id,
      });
    },

    editComment: async (
      parent: null,
      { id, comment },
      { user, services }: GraphQLContext,
    ) => {
      if (!user.id)
        throw new GraphQLError("Authentication required", {
          extensions: { code: "UNAUTHENTICATED" },
        });

      return services.comment.editComment({ id, comment });
    },

    deleteComment: async (
      parent: null,
      { id },
      { user, services }: GraphQLContext,
    ) => {
      if (!user.id)
        throw new GraphQLError("Authentication required", {
          extensions: { code: "UNAUTHENTICATED" },
        });

      return services.comment.deleteComment(id);
    },

    // Like Post Mutation
    likePost: async (
      parent: null,
      { postId, isLiked },
      { user, services }: GraphQLContext,
    ) => {
      if (!user.id)
        throw new GraphQLError("Authentication required", {
          extensions: { code: "UNAUTHENTICATED" },
        });

      return services.likePost.likeIt({ userId: user.id, isLiked, postId });
    },

    unLikePost: async (
      parent: null,
      { id, isLiked },
      { user, services }: GraphQLContext,
    ) => {
      if (!user.id)
        throw new GraphQLError("Authentication required", {
          extensions: { code: "UNAUTHENTICATED" },
        });

      return services.likePost.alterLike({ id, isLiked });
    },

    removeLikePost: async (
      parent: null,
      { id },
      { user, services }: GraphQLContext,
    ) => {
      if (!user.id)
        throw new GraphQLError("Authentication required", {
          extensions: { code: "UNAUTHENTICATED" },
        });

      return services.likePost.removeLike(id);
    },

    // Image Mutation
    uploadImage: async (
      parent: null,
      { image },
      { user, services }: GraphQLContext,
    ) => {
      if (!user.id)
        throw new GraphQLError("Authentication required", {
          extensions: { code: "UNAUTHENTICATED" },
        });

      return services.image.uploadImage(user.id, image);
    },
  },
  Subscription: {
    // Work on Subscription to subscribe self
    onEvent: {
      subscribe: (
        root: null,
        input: null,
        { user, services }: GraphQLContext,
      ) => {
        const userId = user.id;

        if (!userId) {
          throw new Error("Unauthorized Entity");
        }

        try {
          const payload = services.subscription.event(userId);

          return payload;
        } catch (error) {
          console.log(`[Subscription Error]: ${error.message}`);
          throw new Error(error.message);
        }
      },
    },
  },
  EventPayload: {
    __resolveType(obj) {
      // console.log("Obj data", obj);

      if (obj.__typename) {
        return obj.__typename;
      }

      if (obj.content && obj.chatRoom) {
        return "Message";
      }

      if (obj.isAccepted !== undefined) {
        return "FriendRequest";
      }

      if (obj.status) {
        return "User";
      }

      if (obj.isRead !== undefined) {
        return "Notification";
      }
      return null;
    },
  },
};
