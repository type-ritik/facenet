import { useDispatch, useSelector } from "react-redux";
import { logOut, profileImageUpdate } from "../redux/user/userSlice";
import type { UserObjState } from "../utils/userInterfaces";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { FiCamera, FiEdit } from "react-icons/fi";
import EditProfile from "../components/helperComponent/Card/EditProfile";
import { useNavigate } from "react-router-dom";
import { useGetPost } from "../services/PostService";
import type { postState } from "../utils/postInterfaces";
import { useApolloClient, useQuery } from "@apollo/client";
import { FOLLOWERS_COUNT, FOLLOWINGS_COUNT } from "../services/FriendService";
import { useUpdateProfileImage } from "../services/AuthService";
import toast from "react-hot-toast";

const CURRENT_STATE = {
  MY_POST: "MY_POST",
  LIKED_POST: "LIKED_POST",
  COMMENT_POST: "COMMENT_POST",
} as const;

type CurrentState = (typeof CURRENT_STATE)[keyof typeof CURRENT_STATE];

const TABS: { key: CurrentState; label: string }[] = [
  { key: CURRENT_STATE.MY_POST, label: "My posts" },
  { key: CURRENT_STATE.LIKED_POST, label: "Liked" },
  { key: CURRENT_STATE.COMMENT_POST, label: "Commented" },
];

const AVATAR = "https://pixabay.com";

const delay = (i: number) => ({ "--i": i }) as React.CSSProperties;

// Placeholder rows for the Liked / Commented tabs (replace with real queries later)
const PLACEHOLDERS = [1, 2, 3, 4, 5];

function StatButton({
  label,
  value,
  onClick,
}: {
  label: string;
  value: number;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="group flex flex-1 flex-col items-center rounded-xl px-4 py-2 transition hover:bg-teal-50 focus-visible:outline-2 focus-visible:outline-teal-600"
    >
      <span className="text-xl font-semibold text-slate-900 transition-transform group-hover:scale-110">
        {value}
      </span>
      <span className="text-xs text-slate-500">{label}</span>
    </button>
  );
}

function PostSkeleton() {
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-teal-100 bg-white p-4">
      <div className="skeleton h-4 w-2/5 rounded" />
      <div className="skeleton h-3 w-full rounded" />
      <div className="skeleton h-3 w-4/5 rounded" />
    </div>
  );
}

function PlaceholderPost({ withBody }: { withBody?: boolean }) {
  return (
    <article className="flex flex-col gap-3 rounded-xl border border-teal-100 bg-white p-4 transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-center gap-3">
        <img
          src={AVATAR}
          alt=""
          className="h-10 w-10 shrink-0 rounded-full object-cover"
        />
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-sm font-semibold text-slate-900">
            Lorem ipsum dolor sit consectetur elit.
          </h3>
          <p className="text-xs text-slate-500">
            Posted by <span className="text-teal-700">Milo Kibo</span> · 12 July
            2023
          </p>
        </div>
        <button className="text-sm font-semibold text-teal-700 hover:underline">
          Follow
        </button>
      </div>
      {withBody && (
        <p className="text-sm text-slate-700">
          Lorem ipsum dolor sit amet consectetur adipisicing elit. Quis
          voluptatibus, quod, quia, quos voluptates quibusdam.
        </p>
      )}
      <footer className="flex justify-between border-t border-teal-50 pt-2 text-xs text-slate-500">
        <span>Likes: 20</span>
        {withBody && <span>Views: 50</span>}
      </footer>
    </article>
  );
}

function ProfilePage() {
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [currentComponent, setCurrentComponent] = useState<CurrentState>(
    CURRENT_STATE.MY_POST,
  );

  const [imageString, setImageString] = useState("");
  const [imgUploadLoading, setImgUploadLoading] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // API hook
  const { updateProfileImage, loading: imageUploadLoading } =
    useUpdateProfileImage();

  const isUploading = imgUploadLoading || imageUploadLoading;

  // Trigger hidden file input on avatar click
  const handleAvatarClick = () => {
    if (isUploading) return;
    fileInputRef.current?.click();
  };

  // Upload base64 image to backend
  const handleUpload = async (base64Image: string) => {
    if (!base64Image) return null;

    setImgUploadLoading(true);

    try {
      const { data } = await updateProfileImage({
        variables: {
          image: base64Image,
        },
      });

      const uploadedUrl = data?.updateProfileImage?.url;
      if (!uploadedUrl || typeof uploadedUrl !== "string") {
        throw new Error("Image upload failed. No URL returned.");
      }

      dispatch(profileImageUpdate({ url: uploadedUrl }));
      toast.success("Profile image updated successfully.");
      return uploadedUrl;
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Unable to upload profile image.";

      toast.error(message);
      setImageString("");
      return null;
    } finally {
      setImgUploadLoading(false);
    }
  };

  // Select and immediately upload image
  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];

    if (!file) return;

    if (file.size > 7 * 1024 * 1024) {
      toast.error("Image must be smaller than 7 MB.");
      event.target.value = "";
      return;
    }

    if (!file.type.startsWith("image/")) {
      toast.error("Please select a valid image.");
      event.target.value = "";
      return;
    }

    const reader = new FileReader();

    reader.onloadend = async () => {
      if (typeof reader.result === "string") {
        setImageString(reader.result);
        await handleUpload(reader.result);
      }
    };

    reader.onerror = () => {
      toast.error("Unable to read image.");
    };

    reader.readAsDataURL(file);

    // Allow selecting the same file again
    event.target.value = "";
  };

  const navigate = useNavigate();
  const dispatch = useDispatch();
  const apollo = useApolloClient();
  const { currentUser } = useSelector((state: UserObjState) => state.user);
  const userId = currentUser?.user?.id ?? "";

  const { data: frData, error: frError } = useQuery(FOLLOWERS_COUNT);
  const { data: fgData, error: fgError } = useQuery(FOLLOWINGS_COUNT);

  const { loading, error, data, getPosts } = useGetPost();

  useEffect(() => {
    if (userId) {
      getPosts({
        variables: { userId },
      });
    }
  }, [getPosts, userId]);

  const followers: number = frData?.getFollowersCount?.count ?? 0;
  const followings: number = fgData?.getFollowingsCount?.count ?? 0;
  const postData = data as postState | undefined;

  const myPosts = (postData?.getPostsByUserId?.posts ?? []).filter(
    (p) => p.author?.id === userId,
  );

  const handleLogout = async () => {
    window.localStorage.removeItem("token");
    window.localStorage.removeItem("email");
    dispatch(logOut());
    await apollo.clearStore();
  };

  if (frError) console.log("Error fetching followers count:", frError.message);
  if (fgError) console.log("Error fetching followings count:", fgError.message);
  if (error) console.log(error.message);

  const activeIndex = TABS.findIndex((t) => t.key === currentComponent);
  const displayedAvatar =
    imageString || currentUser?.user?.profileImage?.url || AVATAR;

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 pb-10 pt-28 sm:px-6">
      {/* Profile header */}
      <section
        className="anim-rise relative flex flex-col items-center gap-5 rounded-2xl border border-teal-100 bg-white p-5 shadow-sm sm:flex-row sm:p-6"
        style={delay(0)}
      >
        <button
          aria-label="Edit profile"
          onClick={() => setIsEditOpen(true)}
          className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full text-slate-500 transition hover:rotate-12 hover:bg-teal-50 hover:text-teal-700 focus-visible:outline-2 focus-visible:outline-teal-600"
        >
          <FiEdit />
        </button>

        {/* Clickable avatar upload */}
        <div className="avatar-ring spin-once relative shrink-0 rounded-full p-1">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />

          <button
            type="button"
            onClick={handleAvatarClick}
            disabled={isUploading}
            aria-label="Upload profile photo"
            title="Click to change profile photo"
            className="group relative block h-24 w-24 cursor-pointer overflow-hidden rounded-full border-4 border-white bg-white focus-visible:outline-2 focus-visible:outline-teal-600 disabled:cursor-not-allowed"
          >
            <img
              src={displayedAvatar}
              alt="Your profile"
              className={`h-full w-full object-cover transition ${
                isUploading
                  ? "opacity-50"
                  : "group-hover:scale-105 group-hover:brightness-75"
              }`}
            />

            <span
              className={`absolute inset-0 flex flex-col items-center justify-center gap-1 bg-black/45 text-[11px] font-medium text-white transition ${
                isUploading
                  ? "opacity-100"
                  : "opacity-0 group-hover:opacity-100"
              }`}
            >
              <FiCamera className="text-base" />
              <span>{isUploading ? "Uploading..." : "Change"}</span>
            </span>
          </button>
        </div>

        <div className="flex min-w-0 flex-1 flex-col items-center gap-4 sm:items-start">
          <div className="min-w-0 text-center sm:text-left">
            <h1 className="truncate text-xl font-semibold text-slate-900">
              {currentUser?.user?.name}
            </h1>
            <p className="truncate text-sm text-slate-500">
              {currentUser?.user?.email}
            </p>
          </div>

          <div className="flex w-full items-center divide-x divide-teal-100 border-y border-teal-50 py-2">
            <StatButton
              label="Posts"
              value={myPosts.length}
              onClick={() => setCurrentComponent(CURRENT_STATE.MY_POST)}
            />
            <StatButton
              label="Followers"
              value={followers}
              onClick={() => navigate("/friends?tab=followers")}
            />
            <StatButton
              label="Following"
              value={followings}
              onClick={() => navigate("/friends?tab=followings")}
            />
          </div>

          <button
            onClick={handleLogout}
            className="self-center rounded-xl border border-rose-200 px-4 py-1.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 sm:self-end"
          >
            Log out
          </button>
        </div>
      </section>

      {/* Tabs */}
      <section className="flex flex-col gap-4">
        <div className="relative grid grid-cols-3 rounded-xl border border-teal-100 bg-white p-1 shadow-sm">
          <div
            className="pointer-events-none absolute bottom-1 top-1 w-[calc(33.333%-0.25rem)] rounded-lg bg-teal-600 transition-transform duration-200"
            style={{
              transform: `translateX(calc(${activeIndex * 100}% + ${activeIndex * 0.25}rem))`,
            }}
          />
          {TABS.map((tab) => {
            const active = currentComponent === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => setCurrentComponent(tab.key)}
                className={`relative z-10 rounded-lg py-2 text-xs font-semibold transition sm:text-sm ${
                  active ? "text-white" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Tab content */}
        {currentComponent === CURRENT_STATE.MY_POST && (
          <div className="flex flex-col gap-3">
            {loading ? (
              <>
                <PostSkeleton />
                <PostSkeleton />
              </>
            ) : myPosts.length === 0 ? (
              <p className="rounded-xl border border-teal-100 bg-white p-6 text-center text-sm text-slate-500">
                You haven&apos;t published any posts yet.
              </p>
            ) : (
              myPosts.map((post) => (
                <article
                  key={post.id}
                  className="flex flex-col gap-2 rounded-xl border border-teal-100 bg-white p-4 shadow-sm"
                >
                  <h3 className="text-base font-semibold text-slate-900">
                    {post.title}
                  </h3>
                  <p className="text-sm text-slate-700">{post.content}</p>
                </article>
              ))
            )}
          </div>
        )}

        {currentComponent === CURRENT_STATE.LIKED_POST && (
          <div className="flex flex-col gap-3">
            {PLACEHOLDERS.map((i) => (
              <PlaceholderPost key={i} />
            ))}
          </div>
        )}

        {currentComponent === CURRENT_STATE.COMMENT_POST && (
          <div className="flex flex-col gap-3">
            {PLACEHOLDERS.map((i) => (
              <PlaceholderPost key={i} withBody />
            ))}
          </div>
        )}
      </section>

      {isEditOpen && (
        <EditProfile
          isAlterProfileEnable={isEditOpen}
          setIsAlterProfileEnable={setIsEditOpen}
        />
      )}
    </main>
  );
}

export default ProfilePage;
