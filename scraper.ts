import { TelegramClient } from "telegram";
import { StringSession } from "telegram/sessions";
import input from "input";
import fs from "fs";

export class TelegramScraper {
  private client: TelegramClient | null = null;
  private sessionString: string = "";
  private readonly SESSION_FILE = "session.txt";

  constructor(
    private apiId: number,
    private apiHash: string
  ) {
    if (fs.existsSync(this.SESSION_FILE)) {
      this.sessionString = fs.readFileSync(this.SESSION_FILE, "utf8").trim();
    }
  }

  async connect() {
    const stringSession = new StringSession(this.sessionString);
    this.client = new TelegramClient(stringSession, this.apiId, this.apiHash, {
      connectionRetries: 5,
    });

    await this.client.start({
      phoneNumber: async () => await input.text("Phone number: "),
      password: async () => await input.text("2FA password (if set): "),
      phoneCode: async () => await input.text("Code: "),
      onError: (err) => console.log(err),
    });

    const currentSession = this.client.session.save() as unknown as string;
    if (currentSession !== this.sessionString) {
      fs.writeFileSync(this.SESSION_FILE, currentSession);
      this.sessionString = currentSession;
    }

    console.log("Connected to Telegram");
  }

  async scrapeChannel(
    channelIdentifier: string,
    limit: number = 100,
    onMessage: (msg: any) => void
  ) {
    if (!this.client) throw new Error("Client not connected. Call connect() first.");

    const channel = await this.client.getEntity(channelIdentifier);
    let totalFetched = 0;
    let offsetId = 0;

    while (totalFetched < limit) {
      const messages = await this.client.getMessages(channel, {
        limit: Math.min(100, limit - totalFetched),
        offsetId,
      });

      if (!messages.length) break;

      for (const msg of messages) {
        if (msg.message) {
          onMessage(msg);
        }
      }

      totalFetched += messages.length;
      offsetId = (messages[messages.length - 1] as any).id;
      console.log(`Fetched ${totalFetched}/${limit} messages...`);
    }
  }

  async disconnect() {
    if (this.client) {
      await this.client.destroy();
    }
  }
}
