import { TelegramScraper } from "./scraper.ts";
import fs from "fs";
import path from "path";

// Configuration from .env (Bun loads this automatically)
const apiId = parseInt(process.env.TELEGRAM_API_ID || "");
const apiHash = process.env.TELEGRAM_API_HASH || "";
const channel = process.env.TELEGRAM_CHANNEL || "";
const outputPath = path.join(
    process.env.HOME || "",
    "Documents/projects/amharic-keyboard-ai/data/amharic_training_data.txt"
);

// Amharic Unicode Range: \u1200-\u137F
const amharicRegex = /[\u1200-\u137F]/;

function cleanText(text: string): string {
    return text
        .replace(/http\S+/g, "") // Remove links
        .replace(/@\S+/g, "")    // Remove mentions
        .replace(/\s+/g, " ")    // Normalize whitespace
        .trim();
}

async function run() {
    if (!apiId || !apiHash || !channel) {
        console.error("Missing configuration in .env");
        process.exit(1);
    }

    const scraper = new TelegramScraper(apiId, apiHash);
    await scraper.connect();

    console.log(`Starting extraction for ${channel}...`);
    const stream = fs.createWriteStream(outputPath, { flags: "a" });

    let amharicCount = 0;

    await scraper.scrapeChannel(channel, 500, (msg) => {
        if (amharicRegex.test(msg.message)) {
            const cleaned = cleanText(msg.message);
            if (cleaned.length > 10) { // Filter out very short snippets
                stream.write(cleaned + "\n");
                amharicCount++;
            }
        }
    });

    stream.end();
    await scraper.disconnect();
    console.log(`Harvest complete. Saved ${amharicCount} Amharic snippets to ${outputPath}`);
}

run().catch(console.error);
