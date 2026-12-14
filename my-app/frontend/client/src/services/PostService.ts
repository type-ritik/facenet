import { gql, useMutation, useLazyQuery } from "@apollo/client";

// Backend: Mutation.createPost(input: PostInput) -> Post   (authorId comes from the token)
export const CREATE_POST = gql`
  mutation CreatePost($input: PostInput!) {
    createPost(input: $input) {
      id
      title
      content
      createdAt
      author {
        id
        name
        profileImage {
          url
        }
      }
      postImages {
        image {
          id
          url
        }
      }
    }
  }
`;

// Backend: there is NO `getPosts`. Closest is getPostsByUserId(userId) -> [Post]
export const GET_POSTS = gql`
  query GetPostsByUserId($userId: String!) {
    getPostsByUserId(userId: $userId) {
      nextCursor
      posts {
        id
        title
        content
        createdAt
        author {
          id
          name
        }
      }
    }
  }
`;

// Backend: Query.getPostByPostId(postId) -> Post
export const GET_POST_BY_ID = gql`
  query GetPostByPostId($postId: String!) {
    getPostByPostId(postId: $postId) {
      id
      title
      content
      createdAt
      author {
        id
        name
        profileImage {
          url
        }
      }
    }
  }
`;

// Backend: Query.searchPost(text) -> Post
export const SEARCH_POST = gql`
  query SearchPost($text: String!) {
    searchPost(text: $text) {
      id
      title
      content
    }
  }
`;

export const FETCH_ME_POST = gql`
  query FetchMePosts($lastPostId: String) {
    fetchMePosts(lastPostId: $lastPostId) {
      posts {
        id
        title
        content
        createdAt
        author {
          id
          name
          profileImage {
            url
          }
        }
        postImages {
          image {
            id
            url
          }
        }
      }
      nextCursor
    }
  }
`;

export const UPLOAD_IMAGE = gql`
  mutation UploadImage($image: String!) {
    uploadImage(image: $image) {
      id
      url
    }
  }
`;

/** Usage: createPost({ variables: { input: { title, content, category } } }) */
export const useCreatePost = () => {
  const [createPost, { loading, data, error }] = useMutation(CREATE_POST);
  return { createPost, loading, data, error };
};

export const useGetPost = () => {
  const [getPosts ,{ loading, data, error }] = useLazyQuery(GET_POSTS);
  return { loading, data, error, getPosts };
};

export const useGetPostById = () => {
  const [loadPost, { loading, data, error }] = useLazyQuery(GET_POST_BY_ID);
  return { loadPost, loading, data, error };
};

export const useSearchPost = () => {
  const [searchPost, { loading, data, error }] = useLazyQuery(SEARCH_POST);
  return { searchPost, loading, data, error };
};

export const useEntirePost = () => {
  const [loadEntirePost, { loading, data, error }] =
    useLazyQuery(FETCH_ME_POST);
  return { loadEntirePost, loading, data, error };
};

export const useUploadImage = () => {
  const [uploadImage, { loading, data, error }] = useMutation(UPLOAD_IMAGE);

  return { uploadImage, loading, data, error };
};
