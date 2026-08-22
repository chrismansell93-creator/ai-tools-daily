import { NextRequest, NextResponse } from "next/server";
import { cronConfig } from "@/lib/config";
import { getVideoById, upsertVideos } from "@/lib/store";
import { generateSummary, generateKeywords } from "@/lib/genkit";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function authorized(req: NextRequest): boolean {
  const secret = cronConfig.secret;
  if (!secret) {
    if (process.env.NODE_ENV === "production") return false;
    const host = req.headers.get("host") || "";
    return host.startsWith("localhost") || host.startsWith("127.0.0.1");
  }
  const auth = req.headers.get("authorization") || "";
  const bearer = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  const headerSecret = req.headers.get("x-cron-secret") || "";
  return bearer === secret || headerSecret === secret;
}

export async function POST(req: NextRequest) {
  if (!authorized(req)) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized. Provide CRON_SECRET via Authorization header or x-cron-secret header" },
      { status: 401 },
    );
  }

  try {
    const { videoId } = await req.json();

    if (!videoId || typeof videoId !== "string") {
      return NextResponse.json(
        { ok: false, error: "videoId is required" },
        { status: 400 }
      );
    }

    // Get the video from store
    const video = await getVideoById(videoId);
    if (!video) {
      return NextResponse.json(
        { ok: false, error: "Video not found" },
        { status: 404 }
      );
    }

    // Skip if already generated recently
    if (video.aiGeneratedAt) {
      const lastGenerated = new Date(video.aiGeneratedAt);
      const now = new Date();
      const daysSince = (now.getTime() - lastGenerated.getTime()) / (1000 * 60 * 60 * 24);
      if (daysSince < 7) {
        return NextResponse.json(
          {
            ok: true,
            message: "Content already generated recently",
            video: {
              id: video.id,
              aiSummary: video.aiSummary,
              aiKeywords: video.aiKeywords,
            },
          },
          { status: 200 }
        );
      }
    }

    // Generate summary
    let aiSummary: string | undefined;
    try {
      aiSummary = await generateSummary(
        video.title,
        video.description,
        video.channelTitle
      );
    } catch (err) {
      console.error("[generate] Summary generation failed:", err);
    }

    // Generate keywords
    let aiKeywords: string[] | undefined;
    try {
      aiKeywords = await generateKeywords(
        video.title,
        video.description,
        video.tags
      );
    } catch (err) {
      console.error("[generate] Keywords generation failed:", err);
    }

    // Only update if at least one generation succeeded
    if (!aiSummary && !aiKeywords?.length) {
      return NextResponse.json(
        { ok: false, error: "Content generation failed for both summary and keywords" },
        { status: 500 }
      );
    }

    // Determine if we generated new content (not already present)
    const hasSummaryUpdate = aiSummary && aiSummary !== video.aiSummary;
    const hasKeywordsUpdate = aiKeywords?.length && JSON.stringify(aiKeywords) !== JSON.stringify(video.aiKeywords);
    const hasNewContent = hasSummaryUpdate || hasKeywordsUpdate;

    // Update video with generated content
    const updatedVideo = {
      ...video,
      aiSummary: aiSummary || video.aiSummary,
      aiKeywords: aiKeywords?.length ? aiKeywords : video.aiKeywords,
      aiGeneratedAt: hasNewContent ? new Date().toISOString() : video.aiGeneratedAt,
    };

    await upsertVideos([updatedVideo]);

    return NextResponse.json(
      {
        ok: true,
        message: "Content generated successfully",
        video: {
          id: updatedVideo.id,
          aiSummary: updatedVideo.aiSummary,
          aiKeywords: updatedVideo.aiKeywords,
          aiGeneratedAt: updatedVideo.aiGeneratedAt,
        },
      },
      { status: 200 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[generate]", message);
    return NextResponse.json(
      { ok: false, error: message },
      { status: 500 }
    );
  }
}
