export interface ScrapedProduct {
  id: string;
  source_channel: string;
  source_message_id: number;
  source_url: string;
  scraped_at: string;

  brand: string;
  model: string;
  category: string;
  price: number;
  currency: string;
  best_offer: number | null;
  condition: string;
  authenticity: "authentique" | "faux" | "best replica" | "replica" | "incertain";
  description: string;
  raw_text: string;
  images: string[];
  seller_username?: string;
  seller_name?: string;
  location?: string;
  size?: string;
  tags: string[];
}

export interface ParsedMessage {
  brand?: string;
  model?: string;
  category?: string;
  price?: number;
  currency?: string;
  best_offer?: number;
  condition?: string;
  authenticity?: string;
  description?: string;
  seller_username?: string;
  size?: string;
  location?: string;
  tags?: string[];
}
