import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery } from "@apollo/client";
import {GET_NEW_USERS} from "../../services/AuthService"

/* -------------------------------------------------------------------------- */
/*  GraphQL                                                                   */
/*  Adjust field / argument names to match your server's schema.              */
/*  Tip: move this into your services folder next to the other hooks.         */
/* -------------------------------------------------------------------------- */

const PAGE_SIZE = 5;
const SKELETON_KEYS = Array.from({ length: PAGE_SIZE }, (_, i) => i);

/* -------------------------------------------------------------------------- */
/*  Types                                                                     */
/* -------------------------------------------------------------------------- */
export interface FaceNetUser {
  id: string;
  name: string;
  profileImage?:{
    url: string;
  } | null;
  bio?: string | null;
  createdAt: string;
}

interface UsersData {
  getNewUsers: {
    users: FaceNetUser[];
    nextCursor: string;
  };
}

interface UsersVars {
  lastUserId?: string | null;
}

interface WhoIsOnFaceNetProps {
  onFollowChange?: (user: FaceNetUser, isFollowing: boolean) => void;
}

/* -------------------------------------------------------------------------- */
/*  Helpers                                                                   */
/* -------------------------------------------------------------------------- */
function formatTime(time: Date | string | number): string {
  const now = new Date();
  const createdAt = new Date(Number(time));
  const difference = now.getTime() - createdAt.getTime();
  if (Number.isNaN(difference) || difference < 0) return "Just now";

  const seconds = Math.floor(difference / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (days < 1) {
    if (hours > 0) return `${hours} ${hours === 1 ? "hour" : "hours"} ago`;
    if (minutes > 0) {
      return `${minutes} ${minutes === 1 ? "minute" : "minutes"} ago`;
    }
    return seconds <= 5 ? "Just now" : `${seconds} seconds ago`;
  }
  if (days <= 7) return `${days} ${days === 1 ? "day" : "days"} ago`;

  return createdAt.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    ...(createdAt.getFullYear() !== now.getFullYear() && { year: "numeric" }),
  });
}

function initialsOf(name = ""): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0][0];
  const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return (first + last).toUpperCase();
}

/* -------------------------------------------------------------------------- */
/*  Small components                                                          */
/* -------------------------------------------------------------------------- */
function Avatar({ name, src }: { name: string; src?: string | null }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <span
        aria-hidden="true"
        className="grid h-14 w-14 place-items-center rounded-full bg-teal-50 text-base font-semibold text-teal-700"
      >
        {initialsOf(name)}
      </span>
    );
  }

  return (
    <img
      src={src}
      alt={`${name}'s profile photo`}
      loading="lazy"
      width={56}
      height={56}
      onError={() => setFailed(true)}
      className="h-14 w-14 rounded-full bg-slate-100 object-cover"
    />
  );
}

interface UserCardProps {
  user: FaceNetUser;
  isFollowing: boolean;
  onToggleFollow: (user: FaceNetUser) => void;
}

function UserCard({ user, isFollowing, onToggleFollow }: UserCardProps) {
  return (
    <li className="grid grid-cols-[3.5rem_minmax(0,1fr)] items-start gap-x-4 gap-y-3 rounded-xl border border-slate-200 bg-white p-4 min-[420px]:grid-cols-[3.5rem_minmax(0,1fr)_auto]">
      <Avatar name={user.name} src={user?.profileImage?.url} />

      <div className="min-w-0">
        <h3 className="break-words text-base font-semibold leading-tight text-slate-900">
          {user.name}
        </h3>
        <p className="mt-0.5 text-xs text-slate-500">
          <span>{formatTime(user.createdAt)}</span>
        </p>
        {user.bio ? (
          <p className="mt-2 line-clamp-3 break-words text-sm text-slate-600">
            {user.bio}
          </p>
        ) : null}
      </div>

      <button
        type="button"
        aria-pressed={isFollowing}
        aria-label={`${isFollowing ? "Unfollow" : "Follow"} ${user.name}`}
        onClick={() => onToggleFollow(user)}
        className={`col-span-2 h-10 rounded-full border px-5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 min-[420px]:col-span-1 ${
          isFollowing
            ? "border-teal-600 bg-white text-teal-700 hover:bg-teal-50"
            : "border-teal-600 bg-teal-600 text-white hover:bg-teal-700"
        }`}
      >
        {isFollowing ? "Following" : "Follow"}
      </button>
    </li>
  );
}

function SkeletonCard() {
  return (
    <li
      aria-hidden="true"
      className="grid grid-cols-[3.5rem_minmax(0,1fr)] items-start gap-x-4 gap-y-3 rounded-xl border border-slate-200 bg-white p-4 min-[420px]:grid-cols-[3.5rem_minmax(0,1fr)_auto]"
    >
      <span className="h-14 w-14 animate-pulse rounded-full bg-slate-200 motion-reduce:animate-none" />
      <div className="min-w-0 space-y-2 pt-1">
        <span className="block h-3 w-2/5 animate-pulse rounded bg-slate-200 motion-reduce:animate-none" />
        <span className="block h-3 w-1/3 animate-pulse rounded bg-slate-200 motion-reduce:animate-none" />
        <span className="block h-3 w-11/12 animate-pulse rounded bg-slate-200 motion-reduce:animate-none" />
      </div>
      <span className="col-span-2 h-10 w-full animate-pulse rounded-full bg-slate-200 motion-reduce:animate-none min-[420px]:col-span-1 min-[420px]:w-24" />
    </li>
  );
}

function RetryButton({
  onClick,
  children,
}: {
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="h-10 rounded-full border border-teal-600 bg-white px-5 text-sm font-semibold text-teal-700 transition-colors hover:bg-teal-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
    >
      {children}
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/*  Main component                                                            */
/* -------------------------------------------------------------------------- */
export default function WhoIsOnFaceNet({ onFollowChange }: WhoIsOnFaceNetProps) {
  const { data, loading, error, fetchMore, refetch } = useQuery<
    UsersData,
    UsersVars
  >(GET_NEW_USERS, {
    variables: {},
    notifyOnNetworkStatusChange: true,
  });

  const users = data?.getNewUsers.users ?? [];
  const nextCursor = data?.getNewUsers.nextCursor;
  const hasNextPage = Boolean(nextCursor);

  const [followed, setFollowed] = useState<Set<string>>(() => new Set());
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreFailed, setLoadMoreFailed] = useState(false);

  const sentinelRef = useRef<HTMLDivElement>(null);
  const busyRef = useRef(false);

  /* ---- fetch next 5 users ------------------------------------------------ */
  const loadMore = useCallback(async () => {
    if (busyRef.current || !nextCursor) return;
    busyRef.current = true;
    setLoadingMore(true);
    setLoadMoreFailed(false);

    try {
      await fetchMore({
        variables: { lastUserId: nextCursor },
        updateQuery: (prev, { fetchMoreResult }) => {
          if (!fetchMoreResult) return prev;
          // Skip users we already have so a repeated fetch never duplicates a card.
          const seen = new Set(prev.getNewUsers.users.map((u) => u.id));
          const fresh = fetchMoreResult.getNewUsers.users.filter((u) => !seen.has(u.id));
          return {
            ...prev,
            users: {
              ...prev.getNewUsers,
              users: [...prev.getNewUsers.users, ...fresh],
              nextCursor: fetchMoreResult.getNewUsers.nextCursor,
            },
          };
        },
      });
    } catch {
      setLoadMoreFailed(true);
    } finally {
      busyRef.current = false;
      setLoadingMore(false);
    }
  }, [fetchMore, nextCursor]);

  /* ---- infinite scroll: watch an invisible marker below the list --------- */
  // Re-created whenever the list grows, so if the new cards still don't fill
  // the screen the observer fires again and keeps loading.
  useEffect(() => {
    const node = sentinelRef.current;
    if (!node || !hasNextPage || loadMoreFailed) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) void loadMore();
      },
      { rootMargin: "240px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasNextPage, loadMore, loadMoreFailed, users.length]);

  /* ---- follow ------------------------------------------------------------ */
  const toggleFollow = useCallback(
    (user: FaceNetUser) => {
      const nowFollowing = !followed.has(user.id);
      setFollowed((prev) => {
        const next = new Set(prev);
        if (nowFollowing) next.add(user.id);
        else next.delete(user.id);
        return next;
      });
      onFollowChange?.(user, nowFollowing);
    },
    [followed, onFollowChange],
  );

  const initialLoading = loading && users.length === 0;
  const initialError = Boolean(error) && users.length === 0;

  return (
    <section
      aria-labelledby="who-is-on-facenet-title"
      className="rounded-2xl border border-teal-100 bg-white p-4 shadow-sm sm:p-6"
    >
      <header className="mb-4 sm:mb-5">
        <h2
          id="who-is-on-facenet-title"
          className="text-lg font-semibold text-slate-900 sm:text-xl"
        >
          Who’s on FaceNet
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Newest members. Follow people to see their posts.
        </p>
      </header>

      {initialError ? (
        <div
          role="alert"
          className="rounded-xl border border-slate-200 bg-slate-50 px-5 py-10 text-center"
        >
          <p className="font-semibold text-slate-900">
            We couldn’t load new members.
          </p>
          <p className="mb-4 mt-1 text-sm text-slate-500">
            Check your connection and try again.
          </p>
          <RetryButton onClick={() => void refetch()}>Try again</RetryButton>
        </div>
      ) : initialLoading ? (
        <ul
          aria-busy="true"
          aria-label="Loading members"
          className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4"
        >
          {SKELETON_KEYS.map((key) => (
            <SkeletonCard key={key} />
          ))}
        </ul>
      ) : users.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-5 py-10 text-center">
          <p className="font-semibold text-slate-900">No new members yet.</p>
          <p className="mt-1 text-sm text-slate-500">Check back soon.</p>
        </div>
      ) : (
        <>
          <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4">
            {users.map((user) => (
              <UserCard
                key={user.id}
                user={user}
                isFollowing={followed.has(user.id)}
                onToggleFollow={toggleFollow}
              />
            ))}
            {loadingMore &&
              SKELETON_KEYS.slice(0, 2).map((key) => (
                <SkeletonCard key={`more-${key}`} />
              ))}
          </ul>

          {/* Invisible marker: when it scrolls into view, the next 5 users load. */}
          <div ref={sentinelRef} aria-hidden="true" className="h-px" />

          <div
            aria-live="polite"
            className="grid min-h-14 place-items-center pt-4"
          >
            {loadMoreFailed ? (
              <div className="flex flex-wrap items-center justify-center gap-3 text-sm text-slate-500">
                <span>Couldn’t load more members.</span>
                <RetryButton onClick={() => void loadMore()}>
                  Try again
                </RetryButton>
              </div>
            ) : !hasNextPage ? (
              <span className="text-sm text-slate-500">
                You’ve seen everyone for now.
              </span>
            ) : null}
          </div>
        </>
      )}
    </section>
  );
}
