import type { MetadataRoute } from "next";
import { siteConfig } from "@/lib/config";
import { getTopics } from "@/lib/topics";
import { getVideos } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteConfig.url;
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${base}/`, lastModified: now, changeFrequency: "hourly", priority: 1 },
    { url: `${base}/search`, lastModified: now, changeFrequency: "daily", priority: 0.5 },
    { url: `${base}/privacy`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { url: `${base}/disclosure`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
  ];

  const topicRoutes: MetadataRoute.Sitemap = getTopics().map((t) => ({
    url: `${base}/topic/${t.slug}`,
    lastModified: now,
    changeFrequency: "daily",
    priority: 0.7,
  }));

  const { videos } = await getVideos({ limit: siteConfig.maxStoredVideos });
  const videoRoutes: MetadataRoute.Sitemap = videos.map((v) => ({
    url: `${base}/video/${v.id}`,
    lastModified: v.publishedAt ? new Date(v.publishedAt) : now,
    changeFrequency: "weekly",
    priority: 0.6,
  }));

  return [...staticRoutes, ...topicRoutes, ...videoRoutes];
}
