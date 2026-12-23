import { useState, useRef } from "react";
import { useTelegramFeed, TelegramPost } from "../../hooks/useTelegramFeed";
import { Play, Pause, Volume2, VolumeX } from "lucide-react";
import Heading from "./Heading";

const CHANNEL = "https://t.me/PhilosophDiferent";

const CustomVideoPlayer = ({ src }: { src: string }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);

  const togglePlay = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (videoRef.current) {
      if (isPlaying) {
        videoRef.current.pause();
      } else {
        videoRef.current.play();
      }
      setIsPlaying(!isPlaying);
    }
  };

  const toggleMute = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (videoRef.current) {
      videoRef.current.muted = !isMuted;
      setIsMuted(!isMuted);
    }
  };

  return (
    <div
      className="relative w-full rounded-md overflow-hidden bg-black/50 border border-white/5 z-10 group cursor-pointer"
      onClick={togglePlay}
    >
      <video
        ref={videoRef}
        src={src}
        className="w-full h-auto max-h-[450px] object-contain"
        onEnded={() => setIsPlaying(false)}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        playsInline
      />

      {/* Play/Pause Overlay */}
      <div
        className={`absolute inset-0 bg-black/40 flex items-center justify-center transition-opacity duration-300 ${isPlaying ? "opacity-0" : "opacity-100 group-hover:opacity-100"}`}
      >
        <div className="w-12 h-12 rounded-full bg-green-500/20 border border-green-500 flex items-center justify-center text-green-500 backdrop-blur-sm transition-transform group-hover:scale-110 shadow-[0_0_15px_rgba(34,197,94,0.3)]">
          {isPlaying ? (
            <Pause size={24} fill="currentColor" />
          ) : (
            <Play size={24} fill="currentColor" className="ml-1" />
          )}
        </div>
      </div>

      {/* Mute Button */}
      <div className="absolute bottom-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity">
        <button
          onClick={toggleMute}
          className="p-2 rounded-full bg-black/60 border border-white/10 text-white hover:text-green-500 backdrop-blur-sm transition-colors"
        >
          {isMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
        </button>
      </div>
    </div>
  );
};

const Post = ({ post, featured = false }: { post: TelegramPost; featured?: boolean }) => (
  <article>
    <p className={`font-mono text-xs mb-3 ${featured ? "text-green-400" : "text-gray-500"}`}>
      {new Date(post.date).toLocaleDateString()}
    </p>
    {post.photoUrl && (
      <img src={post.photoUrl} alt="Telegram post media" loading="lazy" className="mb-3 w-full max-h-72 rounded-xl object-cover" />
    )}
    {post.videoUrl && <CustomVideoPlayer src={post.videoUrl} />}
    {post.text && (
      <div
        className={`break-words [&_a]:text-green-400 [&_a]:underline [&_tg-emoji]:inline-block ${
          featured ? "text-xl md:text-3xl font-semibold leading-snug text-white" : "text-[15px] md:text-lg text-[#e8f1ff]"
        }`}
        dangerouslySetInnerHTML={{ __html: post.text }}
      />
    )}
  </article>
);

const TelegramFeed = () => {
  const { posts, loading, error, isFallback } = useTelegramFeed("PhilosophDiferent");
  const [visibleCount, setVisibleCount] = useState(4);
  const [first, ...rest] = posts.slice(0, visibleCount);

  return (
    <div className="w-full">
      <Heading
        size="text-[11.7cqw]"
        note={
          <a href={CHANNEL} target="_blank" rel="noreferrer" className="hover:underline">
            // telegram stream ↗{isFallback && " (offline backup)"}
          </a>
        }
      >
        transmissions
      </Heading>

      {loading && <p className="font-mono text-sm text-gray-500 animate-pulse">ESTABLISHING CONNECTION...</p>}
      {error && <p className="font-mono text-sm text-red-400">[ERROR]: Failed to intercept signal ({error})</p>}

      {first && (
        <div className="grid gap-10 lg:grid-cols-12 items-start">
          <div data-snow="full" className="lg:col-span-7 rounded-3xl bg-[#12161a]/90 p-6 md:p-11">
            <Post post={first} featured />
          </div>
          <div className="lg:col-span-5 space-y-6">
            {rest.map((post) => (
              <div key={post.id} className="border-t border-white/10 pt-5">
                <Post post={post} />
              </div>
            ))}
            {visibleCount < posts.length && (
              <button
                onClick={() => setVisibleCount((n) => n + 4)}
                className="rounded-full border border-white/10 px-5 py-2 font-mono text-xs text-gray-300 hover:border-green-400 hover:text-green-400"
              >
                LOAD MORE TRANSMISSIONS
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default TelegramFeed;
