import { chromium, BrowserContext, Page, Browser } from '@playwright/test';
import * as fs from 'fs/promises';
import * as path from 'path';

// --- Configuration ---
const USER_DATA_DIR = path.join(process.env.HOME || process.env.USERPROFILE || __dirname, 'playwright_telegram_profile');

// IMPORTANT: Use the exact URL from your browser after navigating to the channel
const CHANNEL_URL = "https://web.telegram.org/k/#@ChannelName"; // <<< REPLACE THIS with your channel's exact URL

const OUTPUT_DIR = 'scraped_data';
const OUTPUT_FILE = path.join(OUTPUT_DIR, 'posts.md');

const SCROLL_PAUSE_TIME = 2000;
const MAX_SCROLLS = 50;
const MAX_MESSAGE_COUNT = 1000;

// --- Main Scraping Function ---
async function scrapeTelegramChannel() {
    let browser: Browser | null = null;
    let context: BrowserContext | null = null;

    try {
        await fs.mkdir(OUTPUT_DIR, { recursive: true });

        browser = await chromium.launchPersistentContext(USER_DATA_DIR, {
            headless: false,
            args: ['--start-maximized'],
            viewport: null
        });
        context = browser;

        const page = await context.newPage();
        console.log("Playwright browser launched.");

        await page.goto("https://web.telegram.org/k/", { waitUntil: 'domcontentloaded' });
        console.log("Navigated to Telegram Web. Please complete manual login if prompted.");

        try {
            await page.waitForSelector(".chatlist, .folders-tags", { timeout: 60000 });
            console.log("Login detected. Telegram interface loaded.");
        } catch (error) {
            console.error("Timed out waiting for Telegram interface to load. Ensure you've logged in manually.");
            throw error;
        }

        console.log(`Navigating to channel: ${CHANNEL_URL}`);
        await page.goto(CHANNEL_URL, { waitUntil: 'domcontentloaded' });
        await page.waitForTimeout(SCROLL_PAUSE_TIME * 2); // Give it extra time to load channel content

        // --- CORRECTED SELECTOR FOR MESSAGES CONTAINER using :has() ---
        // This targets a 'div.scrollable.scrollable-y' that *contains* a 'div.bubbles-inner'
        const messagesContainerSelector = 'div.scrollable.scrollable-y:has(div.bubbles-inner)';
        console.log(`Waiting for messages container (${messagesContainerSelector}) to load...`);
        await page.waitForSelector(messagesContainerSelector, { timeout: 30000 });
        const messagesContainer = await page.locator(messagesContainerSelector).first();
        console.log("Messages container loaded.");

        const scrapedPosts: { id: string; html_content: string; timestamp: number; date_str: string; }[] = [];
        const uniqueMessageIds = new Set<string>();

        let previousUniqueMessageCount = 0;

        console("\n--- Starting to scroll and scrape ---");
        for (let i = 0; i < MAX_SCROLLS; i++) {
            console(`Scrolling up... (scroll ${i + 1}/${MAX_SCROLLS})`);

            await messagesContainer.evaluate((node) => {
                node.scrollTop = 0; // Scroll to the very top to load older messages
            });
            await page.waitForTimeout(SCROLL_PAUSE_TIME);

            // Get all 'bubble channel-post' elements within the messages container
            // Ensure these are posts, not service messages or date headers
            const currentMessagesOnScreen = await messagesContainer.locator('div.bubble.channel-post[data-mid]').all();
            console(`  Found ${currentMessagesOnScreen.length} message elements on screen.`);

            let newMessagesAddedThisScroll = 0;
            for (const msgElement of currentMessagesOnScreen) {
                try {
                    const messageId = await msgElement.getAttribute('data-mid');
                    const timestampStr = await msgElement.getAttribute('data-timestamp');
                    const timestamp = timestampStr ? parseInt(timestampStr) : 0;
                    const dateObj = timestamp ? new Date(timestamp * 1000) : null;
                    const date_str = dateObj ? dateObj.toLocaleString() : 'N/A';

                    if (messageId && !uniqueMessageIds.has(messageId)) {
                        // Crucial: Get the inner HTML of the 'translatable-message' span
                        const translatableSpan = msgElement.locator('span.translatable-message').first();
                        // Check if the span exists before trying to get its innerHTML
                        if (await translatableSpan.isVisible()) { // Or check elementHandle is not null
                            const htmlContent = await translatableSpan.innerHTML();

                            if (htmlContent) {
                                scrapedPosts.push({
                                    id: messageId,
                                    html_content: htmlContent,
                                    timestamp: timestamp,
                                    date_str: date_str,
                                });
                                uniqueMessageIds.add(messageId);
                                newMessagesAddedThisScroll++;
                            }
                        }
                    }
                } catch (e) {
                    // This can happen if an element is briefly detached or doesn't have expected children
                    // console.warn(`    Error processing message element: ${e}`);
                    continue; // Skip this message and continue with others
                }
            }

            console(`  Added ${newMessagesAddedThisScroll} new messages this scroll. Total scraped: ${scrapedPosts.length}`);

            if (uniqueMessageIds.size >= MAX_MESSAGE_COUNT) {
                console(`Reached MAX_MESSAGE_COUNT (${MAX_MESSAGE_COUNT}). Stopping.`);
                break;
            }

            if (uniqueMessageIds.size === previousUniqueMessageCount && i > 0) {
                console("No new unique messages loaded after scrolling. Assuming end of channel or no more messages.");
                break;
            }
            previousUniqueMessageCount = uniqueMessageIds.size;
        }

        console(`\n--- Finished scraping. Total unique messages scraped: ${scrapedPosts.length} ---`);

        scrapedPosts.sort((a, b) => a.timestamp - b.timestamp);

        let markdownContent = `# Posts from Telegram Channel: ${CHANNEL_URL}\n\n`;
        markdownContent += `Scraped on: ${new Date().toLocaleString()}\n\n`;
        markdownContent += `Total Posts: ${scrapedPosts.length}\n\n`;
        markdownContent += "---\n\n";

        for (const post of scrapedPosts) {
            markdownContent += `## Message ID: ${post.id}\n`;
            markdownContent += `**Date/Time:** ${post.date_str}\n\n`;
            markdownContent += `\`\`\`html\n${post.html_content}\n\`\`\`\n\n`;
            markdownContent += "---\n\n";
        }

        await fs.writeFile(OUTPUT_FILE, markdownContent, { encoding: 'utf-8' });
        console(`Scraped data saved to '${OUTPUT_FILE}'`);

    } catch (error) {
        console.error("An error occurred during scraping:", error);
    } finally {
        if (browser) {
            await browser.close();
            console("Browser closed.");
        }
    }
}

scrapeTelegramChannel();