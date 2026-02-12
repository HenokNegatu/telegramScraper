# 📡 Telegram Scraper Core

A modular, high-performance Telegram scraping library built with [GramJS](https://gram.js.org/) and [Bun](https://bun.sh/). This project is designed to serve as a core library for various data extraction tasks, such as harvesting training data for AI models.

## 🚀 Features

- **Modular Architecture**: Core logic is encapsulated in a reusable `TelegramScraper` class.
- **Session Persistence**: Automatically handles and saves Telegram sessions for seamless reconnection.
- **Environment Driven**: Configuration managed via `.env` for security and flexibility.
- **Fast & Efficient**: Built on GramJS for direct MTProto access without browser overhead.

## 🛠️ Setup

1. **Install Dependencies**:
   ```bash
   bun install
   ```

2. **Configure Environment**:
   Create a `.env` file in the root directory (already ignored by Git):
   ```env
   TELEGRAM_API_ID=your_api_id
   TELEGRAM_API_HASH=your_api_hash
   TELEGRAM_CHANNEL=@target_channel
   ```

3. **Authentication**:
   On the first run, the scraper will prompt for your phone number and the code sent by Telegram. It will save a `session.txt` file for future use.

## 📖 Usage

### Core Library Example
You can import the `TelegramScraper` class into any script:

```typescript
import { TelegramScraper } from "./scraper.ts";

const scraper = new TelegramScraper(apiId, apiHash);
await scraper.connect();
await scraper.scrapeChannel("@channel", 100, (msg) => {
  console.log(msg.message);
});
```

### Amharic Harvesting
To harvest Amharic text for the `amharic-keyboard-ai` project:

```bash
bun run harvest_amharic.ts
```

### API Reference

#### `TelegramScraper` Class

**`new TelegramScraper(apiId: number, apiHash: string)`**
- `apiId`: Your Telegram API ID.
- `apiHash`: Your Telegram API Hash.

**`connect(): Promise<void>`**
- Establishes connection and handles authentication if needed.
- Saves/loads session from `session.txt`.

**`scrapeChannel(channelIdentifier: string, limit: number, onMessage: (msg: any) => void): Promise<void>`**
- `channelIdentifier`: The channel username (e.g., `@ExampleChannel`) or ID.
- `limit`: The maximum number of messages to fetch.
- `onMessage`: A callback function that executes for every message object found.

**`disconnect(): Promise<void>`**
- Safely closes the Telegram connection.

## 📂 Project Structure

- `scraper.ts`: The core `TelegramScraper` class.
- `harvest_amharic.ts`: Specific implementation for Amharic text extraction.
- `.env`: (Local only) Private credentials and configuration.
- `session.txt`: (Local only) Persistent Telegram session string.

---
*Developed for training Amharic AI models.*
