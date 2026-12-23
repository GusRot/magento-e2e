import { env } from './env';

export const productPath = (urlKey: string): string => `/${urlKey}${env.productSuffix}`;
export const categoryPath = (urlKey: string): string => `/${urlKey}${env.categorySuffix}`;
export const searchPath = (term: string): string => `/catalogsearch/result/?q=${encodeURIComponent(term)}`;

export const NO_SIMPLE = 'No simple product found: set PRODUCT_SIMPLE_URL_KEY';
export const NO_CONFIGURABLE = 'No configurable product found: set PRODUCT_CONFIGURABLE_URL_KEY';
export const NO_CATEGORY = 'No category with products found: set CATEGORY_URL_KEY';
