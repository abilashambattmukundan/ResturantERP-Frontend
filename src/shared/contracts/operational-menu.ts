export type OperationalMenuVoiceAlias = { languageCode: string; phrase: string };

export type OperationalMenu = {
  branch: { id: string; name: string; code: string; defaultCurrencyCode: string };
  generatedAtUtc: string;
  categories: Array<{ id: string; code: string; name: string }>;
  products: Array<{ id: string; sku: string; name: string; description?: string; voiceAliases?: OperationalMenuVoiceAlias[]; fulfilmentType: string; kind: string;
    category: { id: string; code: string; name: string }; tax?: { ratePercent: number; isTaxInclusive: boolean };
    price?: { amount: number; currencyCode: string };
    variants: Array<{ id: string; sku: string; name: string; price: { amount: number; currencyCode: string } }>;
    modifierGroups: Array<{ id: string; name: string; minimumSelections: number; maximumSelections: number; isRequired: boolean;
      options: Array<{ id: string; name: string; priceDelta: number; isDefault: boolean }> }> }>;
};
