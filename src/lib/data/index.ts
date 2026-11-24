import { auth } from "./auth";
import { stores } from "./stores";
import { products } from "./products";
import { orders } from "./orders";
import { packs } from "./packs";
import { teams } from "./teams";
import { favorites, licenseKeys, purchases, buyPack } from "./purchases";
import { admin } from "./admin";
import { calendar, calls } from "./calendar";
import { coupons } from "./coupons";
import { referral } from "./referrals";
import { tickets } from "./tickets";
import {
  resselStats,
  resselRecentOrders,
  resselBestProducts,
  resselOrders,
  resselMonthlyRevenue,
  resselPlatforms,
  resselProductFinderResults,
  resselEstimatorResult,
  resselProducts,
  resselAnalyticsBestDays,
  resselAnalyticsCategories,
  resselAnalyticsPlatforms,
  resselAlerts,
  resselSuppliers,
  resselShipments,
  resselReturns,
  resselClients,
  resselPricingSuggestions,
  resselCompetitorAnalysis,
  resselStockForecasts,
  resselMarginByPlatform,
  resselSubscriptionPlans,
  resselCurrentSubscription,
  resselTaxReports,
  resselNotificationRules,
  resselPlatformConnections,
} from "./ressel";
import { resselData } from "./ressel-data";
import { listScraped, getScrapedStats, getScrapedAlerts } from "./scraper";
import { trial, invokeLLM, gamification, isFeatureEnabled, getFeatureStatus } from "./misc";

export type {
  User, Store, Product, Order, OrderItem, Subscription,
  LicenseKey, ProductPack, UserPurchase, Favorite,
  CalendarEvent, CallBooking,
} from "../types";

export const data = {
  auth,
  entities: {
    stores,
    products,
    orders,
    packs,
    favorites,
    licenseKeys,
    purchases,
    calendar,
    calls,
    tickets,
    teams,
    buyPack,
  },
  resselData,
  ressel: {
    stats: resselStats,
    recentOrders: resselRecentOrders,
    bestProducts: resselBestProducts,
    orders: resselOrders,
    monthlyRevenue: resselMonthlyRevenue,
    platforms: resselPlatforms,
    productFinderResults: resselProductFinderResults,
    estimatorResult: resselEstimatorResult,
    products: resselProducts,
    analyticsBestDays: resselAnalyticsBestDays,
    analyticsCategories: resselAnalyticsCategories,
    analyticsPlatforms: resselAnalyticsPlatforms,
    alerts: resselAlerts,
    suppliers: resselSuppliers,
    shipments: resselShipments,
    returns: resselReturns,
    clients: resselClients,
    pricingSuggestions: resselPricingSuggestions,
    competitorAnalysis: resselCompetitorAnalysis,
    stockForecasts: resselStockForecasts,
    marginByPlatform: resselMarginByPlatform,
    subscriptionPlans: resselSubscriptionPlans,
    currentSubscription: resselCurrentSubscription,
    taxReports: resselTaxReports,
    notificationRules: resselNotificationRules,
    platformConnections: resselPlatformConnections,
  },
  admin,
  calendar,
  calls,
  coupons,
  referral,
  scraper: {
    list: listScraped,
    stats: getScrapedStats,
    alerts: getScrapedAlerts,
  },
  trial,
  gamification,
  invokeLLM,
  isFeatureEnabled,
  getFeatureStatus,
};

export default data;
