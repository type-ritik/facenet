import { store } from "../redux/store";
import { tokenRefreshed } from "../redux/user/userSlice";

export class Auth {
  private refreshPromise: Promise<string> | null = null;
  private onTokenRefreshedCallback: (() => void) | null = null;

  private readonly REFRESH_MUTATION: string = `
    mutation RefreshToken {
      refreshToken {
        token
      }
    }
  `;

  public getAccessToken(): string | null {
    return store.getState().user?.currentUser?.token ?? null;
  }

  public setAccessToken(token: string) {
    store.dispatch(tokenRefreshed(token));
  }

  public registerRefreshListener(cb: () => void): void {
    this.onTokenRefreshedCallback = cb;
  }

  public async getValidAccessToken(forceRefresh: boolean = false): Promise<string> {
    const currentToken = this.getAccessToken();

    if (currentToken && !forceRefresh) {
      return currentToken;
    }

    if (this.refreshPromise) {
      return this.refreshPromise;
    }

    this.refreshPromise = (async () => {
      try {
        const response = await fetch(import.meta.env.VITE_API_URL, {
          method: "POST",
          credentials: "include", // Sends the httpOnly refreshToken cookie
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query: this.REFRESH_MUTATION }),
        });

        const { data, errors } = await response.json();
        const newToken: string | undefined = data?.refreshToken?.token;

        if (errors || !newToken) {
          throw new Error("Session expired");
        }

        // Update Redux (single source of truth)
        this.setAccessToken(newToken);

        // Notify Apollo / graphql-ws to reconnect with the new token
        if (this.onTokenRefreshedCallback) {
          this.onTokenRefreshedCallback();
        }

        return newToken;
      } finally {
        this.refreshPromise = null;
      }
    })();

    return this.refreshPromise;
  }
}
