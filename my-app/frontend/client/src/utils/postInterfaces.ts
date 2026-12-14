export interface postObj {
  id: string;
  title: string;
  content: string;
  createdAt: Date;
  author: {
    id: string;
    name: string;
    profileImage: {
      url?: string;
    }
  } | null;
}

// Shape of the data returned by the GET_POSTS query (getPostsByUserId).
export interface postState {
  getPostsByUserId: {
    nextCursor: string;
    posts: postObj[] | null;
  };
}
