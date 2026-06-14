import { checkProfanity, ProfanityCheckerConfig, Language } from 'glin-profanity';
import fs from 'fs';
import path from 'path';
import OpenAI from 'openai';

// Initialize OpenAI client with API key from environment variable
const openaiApiKey = process.env.OPENAI_API_KEY;
const openai = new OpenAI({ apiKey: openaiApiKey })

// Languages you want to enable for custom words
const enabledLanguages: Language[] = ['english']; 

const customWordsPath = path.join(__dirname, 'profanity-words.json');
let customWords: string[] = [];

if (fs.existsSync(customWordsPath)) {
  const wordsByLang = JSON.parse(fs.readFileSync(customWordsPath, 'utf-8'));
  
  customWords = enabledLanguages
    .map(lang => wordsByLang[lang] || [])
    .flat();
}
const config: ProfanityCheckerConfig = {
  languages: enabledLanguages,
  severityLevels: true,
  autoReplace: true,
  replaceWith: '***',
  customWords,
};

export function checkText(text: string) {
  return checkProfanity(text, config);
}

export function isProfane(text: string) {
  return checkText(text).containsProfanity;
}

export function cleanText(text: string) {
  const result = checkText(text);
  return result.processedText || text;
}

export async function moderateContent(text: string){
  // 1️⃣ Local word-level check
  const profanityResult = checkText(text);

  // Skip OpenAI if local profanity found (optional)
  let openAIResult;
  if (!profanityResult.containsProfanity) {
    try {
      const resp = await openai.moderations.create({
        model: 'omni-moderation-latest',
        input: text,
      });
      openAIResult = resp.results[0];
    } catch (err: any) {
      if (err.status === 429) {
        console.warn('OpenAI rate limit exceeded, skipping moderation for now.');
        openAIResult = { flagged: false, categories: {} };
      } else {
        throw err;
      }
    }
  } else {
    openAIResult = { flagged: false, categories: {} };
  }

  return {
    isProfane: profanityResult.containsProfanity,
    cleanedText: profanityResult.processedText || text,
    openAIFlagged: openAIResult.flagged,
    openAICategories: openAIResult.categories,
  };
}