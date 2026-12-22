import React, { useState, useRef, useEffect } from 'react';
import {
  Play,
  Pause,
  Download,
  CheckCircle2,
  Clock,
  ArrowRight,
  FolderArchive,
  RotateCcw,
  Volume2,
  VolumeX,
  Maximize2,
  Sparkles,
  Check,
  Plus,
  Share2,
  Bookmark,
  ThumbsUp,
  FileText,
  Layers,
  Code2,
  ExternalLink,
  Sliders,
  CheckCircle,
  Award
} from 'lucide-react';
import { VideoCourse, DownloadableAsset, VideoLesson } from '../../shared/types/index';

interface VideoLearningCentreProps {
  courses: VideoCourse[];
  onForkCourseAssets: (courseTitle: string, asset: DownloadableAsset) => void;
}

export const VideoLearningCentre: React.FC<VideoLearningCentreProps> = ({
  courses,
  onForkCourseAssets
}) => {
  const [courseList, setCourseList] = useState<VideoCourse[]>(courses);
  const [selectedCourseId, setSelectedCourseId] = useState<string>(courses[0]?.id || '');
  const activeCourse = courseList.find((c) => c.id === selectedCourseId) || courseList[0];

  const [selectedLessonId, setSelectedLessonId] = useState<string>(activeCourse?.lessons[0]?.id || '');
  const activeLesson = activeCourse?.lessons.find((l) => l.id === selectedLessonId) || activeCourse?.lessons[0];

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(activeLesson?.durationSeconds || 1240);
  const [isMuted, setIsMuted] = useState(false);
  const [hasMediaError, setHasMediaError] = useState(false);
  const [activeTab, setActiveTab] = useState<'chapters' | 'downloads' | 'notes' | 'overview'>('chapters');

  // Creator Channel State
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [subscriberCount, setSubscriberCount] = useState(24800);
  const [likesCount, setLikesCount] = useState(1420);
  const [isLiked, setIsLiked] = useState(false);
  const [isSaved, setIsSaved] = useState(false);

  // Synchronized Notes State
  const [notes, setNotes] = useState<{ id: string; timestamp: number; timeLabel: string; text: string }[]>([
    {
      id: 'n_1',
      timestamp: 195,
      timeLabel: '03:15',
      text: 'Remember to set timeout to 15s when dealing with webhook retries.'
    },
    {
      id: 'n_2',
      timestamp: 440,
      timeLabel: '07:20',
      text: 'Crucial: Use isolated state threads rather than ephemeral tokens.'
    }
  ]);
  const [newNoteText, setNewNoteText] = useState('');
  const [completedLessonIds, setCompletedLessonIds] = useState<string[]>([activeCourse?.lessons[0]?.id || '']);

  // Add Video / Course Modal
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [newCourseTitle, setNewCourseTitle] = useState('');
  const [newCourseCategory, setNewCourseCategory] = useState<'AI & Agents' | 'n8n & Workflows' | 'API Engineering' | 'Security'>('n8n & Workflows');
  const [newCourseSummary, setNewCourseSummary] = useState('');
  const [newVideoUrl, setNewVideoUrl] = useState('');

  // Reset duration and state on lesson change
  useEffect(() => {
    if (activeLesson) {
      setDuration(activeLesson.durationSeconds || 1240);
      setCurrentTime(0);
      setIsPlaying(false);
      setHasMediaError(false);
    }
  }, [activeLesson?.id]);

  // Fallback player simulation when running in sandbox or interactive walkthrough mode
  useEffect(() => {
    if (!isPlaying) return;

    if (hasMediaError || !videoRef.current) {
      const interval = setInterval(() => {
        setCurrentTime((prev) => {
          if (prev >= duration) {
            setIsPlaying(false);
            return duration;
          }
          return prev + playbackSpeed;
        });
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [isPlaying, hasMediaError, duration, playbackSpeed]);

  const togglePlay = () => {
    if (isPlaying) {
      if (videoRef.current && !hasMediaError) {
        try {
          videoRef.current.pause();
        } catch {
          // ignore pause errors
        }
      }
      setIsPlaying(false);
    } else {
      setIsPlaying(true);
      if (videoRef.current && !hasMediaError) {
        const playPromise = videoRef.current.play();
        if (playPromise !== undefined) {
          playPromise.catch(() => {
            // Gracefully handle browser restrictions
            setHasMediaError(true);
          });
        }
      }
    }
  };

  const handleSpeedChange = (speed: number) => {
    setPlaybackSpeed(speed);
    if (videoRef.current && !hasMediaError) {
      videoRef.current.playbackRate = speed;
    }
  };

  const handleSeekChapter = (seconds: number) => {
    setCurrentTime(seconds);
    if (videoRef.current && !hasMediaError) {
      try {
        videoRef.current.currentTime = seconds;
      } catch {
        // ignore seek error
      }
      const playPromise = videoRef.current.play();
      if (playPromise !== undefined) {
        playPromise.catch(() => setHasMediaError(true));
      }
    }
    setIsPlaying(true);
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNoteText.trim()) return;
    const mins = Math.floor(currentTime / 60);
    const secs = Math.floor(currentTime % 60);
    const timeLabel = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;

    setNotes((prev) => [
      ...prev,
      {
        id: `note_${Date.now()}`,
        timestamp: Math.floor(currentTime),
        timeLabel,
        text: newNoteText.trim()
      }
    ]);
    setNewNoteText('');
  };

  const toggleLessonComplete = (lessonId: string) => {
    if (completedLessonIds.includes(lessonId)) {
      setCompletedLessonIds(completedLessonIds.filter((id) => id !== lessonId));
    } else {
      setCompletedLessonIds([...completedLessonIds, lessonId]);
    }
  };

  const toggleSubscribe = () => {
    if (isSubscribed) {
      setIsSubscribed(false);
      setSubscriberCount((prev) => prev - 1);
    } else {
      setIsSubscribed(true);
      setSubscriberCount((prev) => prev + 1);
    }
  };

  const toggleLike = () => {
    if (isLiked) {
      setIsLiked(false);
      setLikesCount((prev) => prev - 1);
    } else {
      setIsLiked(true);
      setLikesCount((prev) => prev + 1);
    }
  };

  const handleUploadSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCourseTitle.trim()) return;

    const newCourse: VideoCourse = {
      id: `course_${Date.now()}`,
      title: newCourseTitle.trim(),
      slug: newCourseTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      summary: newCourseSummary.trim() || 'Comprehensive developer guide and workflow walkthrough.',
      instructor: {
        name: 'DevMatrix Engineering',
        role: 'Core Architect',
        avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80'
      },
      level: 'Intermediate',
      durationTotal: '45m',
      thumbnail: 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=600&q=80',
      enrolledCount: 1,
      rating: 5.0,
      category: newCourseCategory,
      progressPercent: 0,
      lessons: [
        {
          id: `les_${Date.now()}`,
          courseId: `course_${Date.now()}`,
          title: '01. Architecture Overview & Setup',
          description: newCourseSummary || 'Initial setup and step-by-step walkthrough.',
          durationSeconds: 960,
          videoUrl: newVideoUrl || 'https://www.w3schools.com/html/mov_bbb.mp4',
          order: 1,
          chapters: [
            { title: 'Introduction', timestampSeconds: 0, durationLabel: '02:00' },
            { title: 'Configuration', timestampSeconds: 120, durationLabel: '06:00' },
            { title: 'Production Deploy', timestampSeconds: 480, durationLabel: '08:00' }
          ],
          assets: [
            {
              name: 'starter-template.json',
              type: 'n8n_template',
              sizeLabel: '14 KB',
              downloadUrl: '#'
            }
          ]
        }
      ]
    };

    setCourseList((prev) => [newCourse, ...prev]);
    setSelectedCourseId(newCourse.id);
    setSelectedLessonId(newCourse.lessons[0].id);
    setShowUploadModal(false);
    setNewCourseTitle('');
    setNewCourseSummary('');
    setNewVideoUrl('');
  };

  const progressPercent = activeCourse
    ? Math.round((completedLessonIds.length / activeCourse.lessons.length) * 100)
    : 0;

  // Active chapter computation
  const currentChapter = activeLesson?.chapters
    ?.slice()
    ?.reverse()
    ?.find((c) => currentTime >= c.timestampSeconds) || activeLesson?.chapters?.[0];

  const formatSeconds = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const secs = Math.floor(sec % 60);
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="space-y-6">
      {/* 1. YouTube-Style Creator Channel Banner & Action Bar */}
      <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-5 shadow-xs transition-colors">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          {/* Channel / Instructor Identity */}
          <div className="flex items-center gap-4">
            <div className="relative">
              <img
                src={activeCourse?.instructor.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80'}
                alt={activeCourse?.instructor.name}
                className="w-14 h-14 rounded-full object-cover ring-2 ring-[#3d523c] dark:ring-[#5b8753]"
              />
              <span className="absolute -bottom-1 -right-1 bg-[#3d523c] text-white p-0.5 rounded-full" title="Verified Creator">
                <Check className="w-3 h-3" />
              </span>
            </div>

            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-[#191c18] dark:text-[#f0f5ef]">
                  {activeCourse?.instructor.name}
                </h2>
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#3d523c] dark:text-[#7da575] bg-[#edf3ec] dark:bg-[#202d1f] px-2 py-0.5 rounded-full">
                  <Award className="w-3 h-3" />
                  Verified Channel
                </span>
              </div>
              <p className="text-xs text-[#5e6659] dark:text-[#9aa897] mt-0.5">
                {activeCourse?.instructor.role} · {(subscriberCount / 1000).toFixed(1)}k subscribers
              </p>
            </div>
          </div>

          {/* Action Buttons: Subscribe & Add Course */}
          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              onClick={toggleSubscribe}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all shadow-xs ${
                isSubscribed
                  ? 'bg-[#edf3ec] dark:bg-[#223021] text-[#3d523c] dark:text-[#c7d5c4] hover:bg-[#e2ebe0]'
                  : 'bg-[#7a1c30] hover:bg-[#8c223a] text-white'
              }`}
            >
              {isSubscribed ? 'Subscribed ✓' : 'Subscribe'}
            </button>

            <button
              onClick={() => setShowUploadModal(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-[#3d523c] hover:bg-[#466c40] text-white rounded-xl text-xs font-semibold shadow-xs transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Course</span>
            </button>

            {/* Course Selector Dropdown */}
            <select
              value={selectedCourseId}
              onChange={(e) => {
                setSelectedCourseId(e.target.value);
                const found = courseList.find((c) => c.id === e.target.value);
                if (found && found.lessons.length > 0) {
                  setSelectedLessonId(found.lessons[0].id);
                }
              }}
              className="bg-[#f6f2eb] dark:bg-[#202b20] border border-[#ded5c7] dark:border-[#2d3b2c] text-[#191c18] dark:text-[#e5ece3] text-xs rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#3d523c]/20"
            >
              {courseList.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* 2. Main Player & Playlist Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column (8 cols): Video Player & Interactive Tabs */}
        <div className="lg:col-span-8 space-y-4">
          {/* YouTube-Style Video Player Container */}
          <div className="relative bg-[#171c17] rounded-2xl overflow-hidden border border-[#2b382a] shadow-lg aspect-video flex flex-col justify-between group select-none">
            {/* Native Video Element (with graceful error protection) */}
            <video
              ref={videoRef}
              src={activeLesson?.videoUrl}
              onTimeUpdate={() => {
                if (videoRef.current) {
                  setCurrentTime(videoRef.current.currentTime);
                }
              }}
              onLoadedMetadata={() => {
                if (videoRef.current) {
                  setDuration(videoRef.current.duration || activeLesson?.durationSeconds || 1240);
                }
              }}
              onError={() => {
                // Gracefully fallback to interactive code walkthrough mode without throwing errors
                setHasMediaError(true);
              }}
              className={`w-full h-full object-cover ${hasMediaError ? 'hidden' : 'block'}`}
            />

            {/* Interactive Architectural Walkthrough Mode (Graceful Fallback) */}
            {hasMediaError && (
              <div className="absolute inset-0 bg-[#161c16] flex flex-col justify-between p-5 pb-16 text-xs font-sans">
                {/* Header info */}
                <div className="flex items-center justify-between border-b border-[#2b3a2a] pb-3">
                  <div className="flex items-center gap-2.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#7a1c30] animate-pulse" />
                    <span className="text-white font-semibold text-sm">
                      {activeLesson?.title || 'Interactive Step Walkthrough'}
                    </span>
                    <span className="text-[10px] px-2 py-0.5 bg-[#253324] text-[#a7c4a1] rounded-full font-medium">
                      Live Simulation
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-xs text-[#9aa897]">
                      {currentChapter ? currentChapter.title : 'Overview'}
                    </span>
                    <button
                      onClick={() => setHasMediaError(false)}
                      title="Reset Stream"
                      className="p-1 text-[#9aa897] hover:text-white transition-colors"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Simulated Visual Code / Graph Canvas */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-auto py-3">
                  <div className="bg-[#101410] border border-[#263325] rounded-xl p-4 text-[12px] font-mono text-[#d3ddd0] space-y-1.5 shadow-inner">
                    <div className="text-[#6d7b6b]">// Chapter: {currentChapter?.title || 'Step Execution'}</div>
                    <div className="text-[#e2b0bc]">export async function processPipeline() &#123;</div>
                    <div className="text-[#a7c4a1] pl-4">const context = await vault.unlockSecret("n8n_prod");</div>
                    <div className="text-[#889885] pl-4">const runner = new WorkflowRunner(context);</div>
                    <div className="text-[#7da575] pl-4">// Execution timestamp: {formatSeconds(currentTime)}</div>
                    <div className="text-[#a7c4a1] pl-4">return await runner.dispatch();</div>
                    <div className="text-[#e2b0bc]">&#125;</div>
                  </div>

                  <div className="bg-[#101410] border border-[#263325] rounded-xl p-4 text-xs space-y-2.5">
                    <div className="flex items-center justify-between text-[#889885] text-[11px]">
                      <span>Active Node</span>
                      <span className="text-[#7da575] font-semibold">Healthy (200 OK)</span>
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex justify-between text-[11px] text-[#c7d5c4]">
                        <span>Throughput Latency</span>
                        <span className="font-mono">18ms</span>
                      </div>
                      <div className="w-full bg-[#1e271e] h-1.5 rounded-full overflow-hidden">
                        <div
                          className="bg-[#3d523c] h-1.5 transition-all duration-300"
                          style={{ width: `${Math.min(100, (currentTime % 100) + 15)}%` }}
                        />
                      </div>
                    </div>
                    <p className="text-[11px] text-[#9aa897] pt-1 leading-relaxed">
                      This interactive stream synchronizes with your lesson timestamps and allows scrub navigation.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Top Overlay Badge */}
            <div className="absolute top-4 left-4 z-10 opacity-0 group-hover:opacity-100 transition-opacity">
              <span className="bg-black/60 backdrop-blur-md text-white text-xs px-2.5 py-1 rounded-lg">
                {currentChapter?.title || activeLesson?.title}
              </span>
            </div>

            {/* Custom Modern YouTube Scrub Bar & Controls */}
            <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-4 pt-8 z-20 flex flex-col gap-2">
              {/* Progress Scrub Line */}
              <div
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const pos = (e.clientX - rect.left) / rect.width;
                  handleSeekChapter(Math.floor(pos * duration));
                }}
                className="w-full h-1.5 hover:h-2.5 bg-white/20 rounded-full cursor-pointer relative transition-all group/scrub"
              >
                <div
                  className="bg-[#7a1c30] h-full rounded-full relative"
                  style={{ width: `${(currentTime / duration) * 100}%` }}
                >
                  <span className="absolute right-0 top-1/2 -translate-y-1/2 w-3.5 h-3.5 bg-white rounded-full shadow-md scale-0 group-hover/scrub:scale-100 transition-transform" />
                </div>
              </div>

              {/* Bottom Control Bar */}
              <div className="flex items-center justify-between text-white text-xs">
                <div className="flex items-center gap-3">
                  <button
                    onClick={togglePlay}
                    className="p-1.5 hover:bg-white/10 rounded-lg transition-colors"
                    title={isPlaying ? 'Pause' : 'Play'}
                  >
                    {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-white" />}
                  </button>

                  <div className="flex items-center gap-1.5 font-mono text-[11px] text-white/80">
                    <span>{formatSeconds(currentTime)}</span>
                    <span>/</span>
                    <span>{formatSeconds(duration)}</span>
                  </div>

                  {/* Volume Toggle */}
                  <button
                    onClick={() => {
                      setIsMuted(!isMuted);
                      if (videoRef.current) {
                        videoRef.current.muted = !isMuted;
                      }
                    }}
                    className="p-1.5 hover:bg-white/10 rounded-lg transition-colors"
                  >
                    {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  {/* Speed Selector */}
                  <div className="flex items-center gap-1 bg-black/40 rounded-lg px-2 py-1">
                    {[1, 1.25, 1.5, 2].map((spd) => (
                      <button
                        key={spd}
                        onClick={() => handleSpeedChange(spd)}
                        className={`text-[10px] px-1.5 py-0.5 rounded ${
                          playbackSpeed === spd ? 'bg-[#7a1c30] text-white font-bold' : 'text-white/60 hover:text-white'
                        }`}
                      >
                        {spd}x
                      </button>
                    ))}
                  </div>

                  <button
                    onClick={() => {
                      if (videoRef.current) {
                        if (document.fullscreenElement) {
                          document.exitFullscreen();
                        } else {
                          videoRef.current.requestFullscreen?.();
                        }
                      }
                    }}
                    className="p-1.5 hover:bg-white/10 rounded-lg transition-colors"
                    title="Fullscreen"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Video Metadata & Engagement Bar */}
          <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-4 space-y-3 shadow-xs transition-colors">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-[#191c18] dark:text-[#f0f5ef]">
                  {activeLesson?.title}
                </h3>
                <p className="text-xs text-[#5e6659] dark:text-[#9aa897] mt-0.5">
                  {activeCourse?.title} · Chapter: {currentChapter?.title}
                </p>
              </div>

              {/* Likes, Save & Share */}
              <div className="flex items-center gap-2">
                <button
                  onClick={toggleLike}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                    isLiked
                      ? 'bg-[#fbf3f5] dark:bg-[#351821] text-[#7a1c30] dark:text-[#f092a8] border-[#e2b0bc]'
                      : 'bg-[#f6f2eb] dark:bg-[#202b20] text-[#5e6659] dark:text-[#c7d5c4] border-[#ded5c7] dark:border-[#2d3b2c] hover:bg-[#ece6dc]'
                  }`}
                >
                  <ThumbsUp className="w-3.5 h-3.5" />
                  <span>{likesCount}</span>
                </button>

                <button
                  onClick={() => setIsSaved(!isSaved)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                    isSaved
                      ? 'bg-[#edf3ec] dark:bg-[#223021] text-[#3d523c] dark:text-[#7da575] border-[#cdddc9]'
                      : 'bg-[#f6f2eb] dark:bg-[#202b20] text-[#5e6659] dark:text-[#c7d5c4] border-[#ded5c7] dark:border-[#2d3b2c] hover:bg-[#ece6dc]'
                  }`}
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  <span>{isSaved ? 'Saved' : 'Save'}</span>
                </button>

                <button
                  onClick={() => toggleLessonComplete(activeLesson?.id || '')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold shadow-xs transition-colors ${
                    completedLessonIds.includes(activeLesson?.id || '')
                      ? 'bg-[#3d523c] text-white'
                      : 'bg-[#f6f2eb] dark:bg-[#202b20] text-[#5e6659] dark:text-[#c7d5c4] border border-[#ded5c7] dark:border-[#2d3b2c]'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{completedLessonIds.includes(activeLesson?.id || '') ? 'Finished' : 'Mark Done'}</span>
                </button>
              </div>
            </div>

            {/* Tab Navigation */}
            <div className="flex items-center gap-2 border-b border-[#e7dfd5] dark:border-[#2b382a] pt-2">
              {[
                { key: 'chapters', label: `Chapters (${activeLesson?.chapters.length || 0})` },
                { key: 'notes', label: `My Notes (${notes.length})` },
                { key: 'downloads', label: `Autoship Files (${activeLesson?.assets.length || 0})` },
                { key: 'overview', label: 'Overview' }
              ].map((t) => (
                <button
                  key={t.key}
                  onClick={() => setActiveTab(t.key as any)}
                  className={`pb-2.5 text-xs font-semibold border-b-2 transition-all ${
                    activeTab === t.key
                      ? 'border-[#3d523c] text-[#3d523c] dark:border-[#7da575] dark:text-[#7da575]'
                      : 'border-transparent text-[#7d8778] dark:text-[#889885] hover:text-[#191c18] dark:hover:text-[#f0f5ef]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Tab 1: Chapters */}
            {activeTab === 'chapters' && (
              <div className="space-y-2 pt-1">
                {activeLesson?.chapters.map((chap) => {
                  const isCurrent = currentChapter?.timestampSeconds === chap.timestampSeconds;
                  return (
                    <div
                      key={chap.timestampSeconds}
                      onClick={() => handleSeekChapter(chap.timestampSeconds)}
                      className={`flex items-center justify-between p-3 rounded-xl cursor-pointer text-xs transition-all border ${
                        isCurrent
                          ? 'bg-[#edf3ec] dark:bg-[#202c1f] border-[#cdddc9] dark:border-[#384936] text-[#3d523c] dark:text-[#a7c4a1] font-semibold'
                          : 'bg-[#faf7f2] dark:bg-[#141b14] border-[#eadecf] dark:border-[#222d21] text-[#2d332a] dark:text-[#c7d5c4] hover:bg-[#f3eee5]'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <Clock className={`w-3.5 h-3.5 ${isCurrent ? 'text-[#3d523c] dark:text-[#7da575]' : 'text-[#889885]'}`} />
                        <span>{chap.title}</span>
                      </div>
                      <span className="text-[11px] font-mono text-[#7d8778] dark:text-[#889885]">
                        {chap.durationLabel}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Tab 2: Timestamped Notes */}
            {activeTab === 'notes' && (
              <div className="space-y-3 pt-1">
                <form onSubmit={handleAddNote} className="flex gap-2">
                  <input
                    type="text"
                    value={newNoteText}
                    onChange={(e) => setNewNoteText(e.target.value)}
                    placeholder="Type a note at the current timestamp..."
                    className="flex-1 bg-[#f6f2eb] dark:bg-[#151c15] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3 py-2 text-xs text-[#191c18] dark:text-[#f0f5ef] focus:outline-none focus:ring-2 focus:ring-[#3d523c]/20"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 bg-[#3d523c] hover:bg-[#466c40] text-white font-semibold text-xs rounded-xl shadow-xs transition-colors shrink-0"
                  >
                    Add Note ({formatSeconds(currentTime)})
                  </button>
                </form>

                <div className="space-y-2">
                  {notes.map((note) => (
                    <div
                      key={note.id}
                      onClick={() => handleSeekChapter(note.timestamp)}
                      className="p-3 bg-[#faf7f2] dark:bg-[#141b14] border border-[#eadecf] dark:border-[#222d21] rounded-xl text-xs flex items-start gap-3 cursor-pointer hover:border-[#3d523c] dark:hover:border-[#5b8753] transition-colors"
                    >
                      <span className="text-[11px] font-mono font-bold text-[#7a1c30] dark:text-[#f092a8] bg-[#fbf3f5] dark:bg-[#351821] px-2 py-0.5 rounded-lg border border-[#e2b0bc] dark:border-[#5f2937]">
                        {note.timeLabel}
                      </span>
                      <p className="text-[#2d332a] dark:text-[#c7d5c4] flex-1 leading-relaxed">{note.text}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Tab 3: Downloads & Starter Assets */}
            {activeTab === 'downloads' && (
              <div className="space-y-2 pt-1">
                {activeLesson?.assets.map((asset, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between p-3 rounded-xl bg-[#faf7f2] dark:bg-[#141b14] border border-[#eadecf] dark:border-[#222d21] text-xs"
                  >
                    <div className="flex items-center gap-3">
                      <FolderArchive className="w-4 h-4 text-[#3d523c] dark:text-[#7da575]" />
                      <div>
                        <span className="font-semibold text-[#191c18] dark:text-[#f0f5ef] block">{asset.name}</span>
                        <span className="text-[10px] text-[#7d8778] dark:text-[#889885]">
                          {asset.type} · {asset.sizeLabel}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => onForkCourseAssets(activeCourse.title, asset)}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-[#edf3ec] dark:bg-[#202b20] hover:bg-[#e2ede1] text-[#3d523c] dark:text-[#7da575] font-semibold text-xs rounded-xl border border-[#cdddc9] dark:border-[#2d3b2c] transition-colors"
                      >
                        <ArrowRight className="w-3.5 h-3.5" />
                        <span>Fork to Autoship</span>
                      </button>

                      <a
                        href={asset.downloadUrl}
                        download
                        className="p-2 bg-[#f6f2eb] dark:bg-[#202b20] text-[#5e6659] dark:text-[#c7d5c4] hover:text-[#191c18] dark:hover:text-white rounded-xl border border-[#ded5c7] dark:border-[#2d3b2c] transition-colors"
                        title="Download file"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Tab 4: Overview */}
            {activeTab === 'overview' && (
              <div className="p-2 space-y-3 text-xs text-[#4d574a] dark:text-[#b4c3b1] leading-relaxed">
                <p>{activeLesson?.description}</p>
                <div className="p-3 bg-[#faf7f2] dark:bg-[#141b14] rounded-xl border border-[#eadecf] dark:border-[#222d21] space-y-1">
                  <span className="font-semibold text-[#191c18] dark:text-[#f0f5ef] block">Key Objectives:</span>
                  <ul className="list-disc list-inside space-y-1 text-[11px]">
                    <li>Understand production deployment pipelines and state threads.</li>
                    <li>Configure secure vault secret tokens without hardcoding keys.</li>
                    <li>Export and test workflows with live telemetry.</li>
                  </ul>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Column (4 cols): Course Playlist & Up Next */}
        <div className="lg:col-span-4 space-y-4">
          {/* Progress Card */}
          <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-4 space-y-2.5 shadow-xs transition-colors">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="text-[#191c18] dark:text-[#f0f5ef]">Course Progress</span>
              <span className="text-[#7a1c30] dark:text-[#f092a8] font-bold">{progressPercent}%</span>
            </div>
            <div className="w-full bg-[#f4efe8] dark:bg-[#121712] rounded-full h-2 overflow-hidden">
              <div
                className="bg-[#3d523c] dark:bg-[#5b8753] h-2 transition-all duration-500 rounded-full"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-[#7d8778] dark:text-[#889885]">
              <span>{completedLessonIds.length} of {activeCourse?.lessons.length} lessons finished</span>
              <span className="font-medium">{activeCourse?.level}</span>
            </div>
          </div>

          {/* Playlist Lessons List */}
          <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl p-4 space-y-2 shadow-xs transition-colors">
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-xs font-bold text-[#191c18] dark:text-[#f0f5ef]">Course Playlist</h4>
              <span className="text-[10px] text-[#7d8778] dark:text-[#889885]">{activeCourse?.lessons.length} lessons</span>
            </div>

            <div className="space-y-2 max-h-[460px] overflow-y-auto pr-1">
              {activeCourse?.lessons.map((lesson, idx) => {
                const isSelected = selectedLessonId === lesson.id;
                const isDone = completedLessonIds.includes(lesson.id);

                return (
                  <div
                    key={lesson.id}
                    onClick={() => setSelectedLessonId(lesson.id)}
                    className={`p-3 rounded-xl border cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-[#edf3ec] dark:bg-[#202c1f] border-[#cdddc9] dark:border-[#384936] shadow-xs'
                        : 'bg-[#faf7f2] dark:bg-[#141b14] border-[#eadecf] dark:border-[#222d21] hover:bg-[#f3eee5]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-0.5">
                        <span className="text-[10px] font-semibold text-[#7d8778] dark:text-[#889885]">Lesson {idx + 1}</span>
                        <h5 className={`text-xs font-medium line-clamp-1 ${isSelected ? 'text-[#3d523c] dark:text-[#a7c4a1] font-semibold' : 'text-[#2d332a] dark:text-[#c7d5c4]'}`}>
                          {lesson.title}
                        </h5>
                      </div>
                      {isDone && <CheckCircle2 className="w-4 h-4 text-[#3d523c] dark:text-[#7da575] shrink-0" />}
                    </div>

                    <div className="flex items-center gap-2 text-[10px] text-[#7d8778] dark:text-[#889885] mt-2">
                      <span>{Math.floor(lesson.durationSeconds / 60)} min</span>
                      <span>•</span>
                      <span>{lesson.chapters.length} chapters</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Add Course Modal */}
      {showUploadModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1a221a] border border-[#e7dfd5] dark:border-[#2b382a] rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#ece6dc] dark:border-[#263325]">
              <h3 className="text-sm font-bold text-[#191c18] dark:text-[#f0f5ef]">Add New Video Course</h3>
              <button
                onClick={() => setShowUploadModal(false)}
                className="text-xs text-[#7d8778] hover:text-[#191c18] dark:hover:text-white"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleUploadSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-[#191c18] dark:text-[#f0f5ef] mb-1">Course Title</label>
                <input
                  type="text"
                  required
                  value={newCourseTitle}
                  onChange={(e) => setNewCourseTitle(e.target.value)}
                  placeholder="e.g. Master n8n AI Agents & Webhook Routing"
                  className="w-full bg-[#f6f2eb] dark:bg-[#151c15] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3 py-2 text-[#191c18] dark:text-[#f0f5ef] focus:outline-none focus:ring-2 focus:ring-[#3d523c]/20"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#191c18] dark:text-[#f0f5ef] mb-1">Category</label>
                <select
                  value={newCourseCategory}
                  onChange={(e) => setNewCourseCategory(e.target.value as any)}
                  className="w-full bg-[#f6f2eb] dark:bg-[#151c15] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3 py-2 text-[#191c18] dark:text-[#f0f5ef] focus:outline-none focus:ring-2 focus:ring-[#3d523c]/20"
                >
                  <option value="n8n & Workflows">n8n & Workflows</option>
                  <option value="AI & Agents">AI & Agents</option>
                  <option value="API Engineering">API Engineering</option>
                  <option value="Security">Security & Vault</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-[#191c18] dark:text-[#f0f5ef] mb-1">Video Stream or Cloud Storage URL</label>
                <input
                  type="url"
                  value={newVideoUrl}
                  onChange={(e) => setNewVideoUrl(e.target.value)}
                  placeholder="https://storage.googleapis.com/... or https://..."
                  className="w-full bg-[#f6f2eb] dark:bg-[#151c15] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3 py-2 text-[#191c18] dark:text-[#f0f5ef] focus:outline-none focus:ring-2 focus:ring-[#3d523c]/20"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#191c18] dark:text-[#f0f5ef] mb-1">Course Summary</label>
                <textarea
                  rows={3}
                  value={newCourseSummary}
                  onChange={(e) => setNewCourseSummary(e.target.value)}
                  placeholder="Provide an overview of what engineers will learn..."
                  className="w-full bg-[#f6f2eb] dark:bg-[#151c15] border border-[#ded5c7] dark:border-[#2b382a] rounded-xl px-3 py-2 text-[#191c18] dark:text-[#f0f5ef] focus:outline-none focus:ring-2 focus:ring-[#3d523c]/20"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowUploadModal(false)}
                  className="px-4 py-2 text-[#5e6659] dark:text-[#9aa897] hover:text-[#191c18] dark:hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#7a1c30] hover:bg-[#8c223a] text-white font-semibold rounded-xl shadow-xs transition-colors"
                >
                  Publish Course
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
