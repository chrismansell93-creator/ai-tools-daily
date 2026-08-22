import { GoogleGenerativeAI } from "@google/generative-ai";

let cachedGenAI: GoogleGenerativeAI | null = null;

function getGenAI(): GoogleGenerativeAI {
  if (cachedGenAI) return cachedGenAI;

  const apiKey = process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("Missing GOOGLE_API_KEY or GEMINI_API_KEY environment variable");
  }
  cachedGenAI = new GoogleGenerativeAI(apiKey);
  return cachedGenAI;
}

/**
 * Generate a concise AI summary of a YouTube video based on its title and description.
 */
export async function generateSummary(
  title: string,
  description: string,
  channelTitle?: string
): Promise<string> {
  try {
    const genAI = getGenAI();
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
    const response = await model.generateContent({
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `You are an expert content curator for educational and AI tool videos. 
      
Based on the following YouTube video information, generate a concise 1-2 sentence summary that highlights the key value and main topic:

Title: ${title}
Description: ${description}
${channelTitle ? `Channel: ${channelTitle}` : ""}

Generate only the summary, no additional text:`,
            },
          ],
        },
      ],
    });

    const text = response.response.text();
    return text.trim();
  } catch (err) {
    console.error("[generateSummary] Error:", err);
    throw err;
  }
}

/**
 * Generate SEO keywords for a YouTube video.
 */
export async function generateKeywords(
  title: string,
  description: string,
  existingTags?: string[]
): Promise<string[]> {
  try {
    const genAI = getGenAI();
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
    const response = await model.generateContent({
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `Generate 5-8 relevant SEO keywords for a YouTube video about AI tools and tutorials.

Title: ${title}
Description: ${description}
${existingTags && existingTags.length > 0 ? `Existing tags: ${existingTags.join(", ")}` : ""}

Return only a JSON array of strings, no other text. Example: ["keyword1", "keyword2", "keyword3"]`,
            },
          ],
        },
      ],
    });

    try {
      const text = response.response.text().trim();
      // Extract JSON array from the response
      const match = text.match(/\[[\s\S]*\]/);
      if (match) {
        const keywords = JSON.parse(match[0]) as string[];
        return Array.isArray(keywords) ? keywords : [];
      }
      return [];
    } catch {
      return [];
    }
  } catch (err) {
    console.error("[generateKeywords] Error:", err);
    throw err;
  }
}

/**
 * Generate engaging short-form content for social media or site description.
 */
export async function generateShortForm(
  title: string,
  description: string,
  maxLength: number = 280
): Promise<string> {
  try {
    const genAI = getGenAI();
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
    const response = await model.generateContent({
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `Create an engaging, concise tweet-like description for a YouTube video about AI tools (max ${maxLength} characters). Focus on the main benefit or learning outcome.

Title: ${title}
Description: ${description}

Generate only the content, no additional text:`,
            },
          ],
        },
      ],
    });

    let text = response.response.text().trim();
    if (text.length > maxLength) {
      text = text.substring(0, maxLength - 3) + "...";
    }
    return text;
  } catch (err) {
    console.error("[generateShortForm] Error:", err);
    throw err;
  }
}

export type GeneratedContent = {
  summary?: string;
  keywords?: string[];
  shortForm?: string;
  generatedAt?: string;
};

