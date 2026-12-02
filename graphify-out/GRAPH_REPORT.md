# Graph Report - NextGent-Fontend  (2026-12-02)

## Corpus Check
- 129 files · ~186,969 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 2 file(s) not represented in the graph (top: .example 1, (none) 1)

## Summary
- 1120 nodes · 2729 edges · 65 communities (58 shown, 7 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 51 edges (avg confidence: 0.87)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- Auth UI & OTP Input
- Checkout & User Management
- Package Dependencies Manifest
- Storefront Home & Mega Menu
- Category Brands Junction Spec
- Cart State & Voucher UI
- Support Tickets & Notifications
- Order Formatter & Test Utils
- Product API DTO & Service
- App Routing & Error Boundary
- Portal Mock Seed & Feedback
- Design System Guidelines (DESIGN.md)
- Product Card & Price Display
- Promotion & Voucher Admin
- Local Shared Store State
- Common UI & Pagination
- Flash Sale Hero Banners
- Header Search & Compare Page
- Admin Portal Shell & Tabs
- Laptop & PC Promo Banners
- TypeScript Compiler Config
- Admin Products CRUD View
- Reviews & Tickets Service
- Order API Service & Mapping
- Dashboard Reports & Payments
- Portal Orders Pipeline View
- API Client & Auth Refresh
- Order Return Eligibility Helpers
- Customer Order Tracking View
- Storefront Layout & Navigation
- Promotion Campaign Modal
- Portal Categories Tree View
- Portal SSE Realtime Client
- Product Specs Editor & Table
- Product & Stock Adjustment
- Variant Schema & Selector
- Order Status Pipeline Labels
- Portal Shipments Management View
- NextGen Brand Logo Identity
- Portal Auto Refresh Hook
- Audit Log View & Formatting
- Portal Return Requests View
- Inventory Service & Types
- Currency Formatting & Modals
- Category API Service & Cache
- Portal FAQ Manager View
- Theme Toggle & Store
- Product Catalog Filter Page
- Return Request Service
- Dynamic Variant Schema Inputs
- Variant Selector Logic
- FAQ Support Topic Mapping
- Reviews & Tickets Admin Actions
- Review Image Uploader
- Order Cancel & Refund Modals
- MinIO Product Images Manager
- Storefront Static Mock Data
- Portal Error Boundary Class
- Audit Log Service & Types
- Top Active Vouchers Selector
- Common Badge Component
- Common Button Component
- Vite Client Env Types

## God Nodes (most connected - your core abstractions)
1. `react` - 66 edges
2. `lucide-react` - 51 edges
3. `formatVND()` - 48 edges
4. `useToastStore` - 33 edges
5. `OrderTrackingPage()` - 32 edges
6. `PortalProductsView()` - 31 edges
7. `sharedStore` - 31 edges
8. `useAuthStore` - 31 edges
9. `PortalOrdersView()` - 27 edges
10. `react-router-dom` - 24 edges

## Surprising Connections (you probably didn't know these)
- `Vietnamese SEO & Viewport Metadata` --semantically_similar_to--> `robots.txt Global Crawler Allow Policy`  [INFERRED] [semantically similar]
  index.html → public/robots.txt
- `Category-Brands Junction Table Implementation Plan` --conceptually_related_to--> `NextGen Smart Tech Mobile Retail Storefront`  [INFERRED]
  docs/superpowers/plans/2026-11-19-category-brands-junction-table.md → README.md
- `Frontend Stack (React 19, TypeScript, Tailwind CSS)` --conceptually_related_to--> `NextGent-Fontend Tech Stack (React, TypeScript, Tailwind CSS, Vite, Zustand)`  [INFERRED]
  docs/superpowers/plans/2026-11-19-category-brands-junction-table.md → README.md
- `Three-Smartphone Flagship Product Cluster` --references--> `iPhone-Style Dynamic Island and Galaxy-Ultra-Style Camera Silhouettes`  [AMBIGUOUS]
  public/banners/banner1.jpg → public/banners/banner1.png
- `handleSubmit()` --calls--> `formatVND()`  [EXTRACTED]
  src/components/portal/PromotionCampaignModal.tsx → src/utils/orderFormatters.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Meta Commerce Visual Language Core** — design_color_tokens, design_dual_cta_pattern, design_optimistic_vf_typography, design_shape_and_radius_scale, design_elevation_and_depth [EXTRACTED 1.00]
- **Category-Brands Full-Stack Implementation Flow** — docs_superpowers_plans_2026_11_19_category_brands_junction_table_category_brands_table, docs_superpowers_plans_2026_11_19_category_brands_junction_table_brand_entity, docs_superpowers_plans_2026_11_19_category_brands_junction_table_brand_repository, docs_superpowers_plans_2026_11_19_category_brands_junction_table_categories_brands_service, docs_superpowers_plans_2026_11_19_category_brands_junction_table_brands_controller, src_services_brandservice, docs_superpowers_plans_2026_11_19_category_brands_junction_table_category_mega_menu, src_pages_portal_portalbrandsview [EXTRACTED 1.00]
- **Storefront Initial Render & SEO Pipeline** — index_seo_metadata, index_hero_banner_preload, index_async_inter_font, index_theme_init_script, index_root_mount_and_main_entry [EXTRACTED 1.00]
- **Flash Sale Deal and Urgency Visual System** — public_banners_banner1_flash_sale_headline, public_banners_banner1_promotional_slogan, public_banners_banner1_stopwatch_urgency_icon, public_banners_banner1_discount_coupon_badges [INFERRED 0.85]
- **Three-Pillar E-Commerce Service Guarantee Strip** — public_banners_banner1_authentic_products_badge, public_banners_banner1_fast_delivery_badge, public_banners_banner1_dedicated_support_badge [EXTRACTED 1.00]
- **Storefront Promo Banner Visual Architecture** — public_banners_banner1_nextgen_brand_identity, public_banners_banner1_flash_sale_headline, public_banners_banner1_smartphone_trio_showcase, public_banners_banner1_split_hero_layout_pattern, public_banners_banner1_storefront_carousel_context [INFERRED 0.85]
- **Flash Sale Urgency and Discount Visual Language** — public_banners_banner1_flash_sale_campaign, public_banners_banner1_lightning_bolt_motif, public_banners_banner1_stopwatch_discount_badges [EXTRACTED 1.00]
- **Storefront Hero Merchandising Composition** — public_banners_banner1_nextgen_brand, public_banners_banner1_flash_sale_campaign, public_banners_banner1_smartphone_trio_showcase, public_banners_banner1_trust_service_badges, public_banners_banner1_storefront_hero_ui_context [INFERRED 0.85]
- **NextGen Laptop & PC Storefront Promo Composition** — public_banners_banner2_banner, public_banners_banner2_nextgen_smart_tech_brand, public_banners_banner2_laptop_pc_campaign, public_banners_banner2_value_proposition_strip, public_banners_banner2_laptop_hardware, public_banners_banner2_desktop_pc_monitor_rig [EXTRACTED 1.00]
- **Four-Pillar Vietnamese Value Proposition Icon Strip** — public_banners_banner2_feature_hieu_nang_manh_me, public_banners_banner2_feature_thiet_ke_hien_dai, public_banners_banner2_feature_ben_bi_on_dinh, public_banners_banner2_feature_ho_tro_chuyen_nghiep [EXTRACTED 1.00]
- **Illuminated Pedestal Laptop & PC Hardware Showcase Trio** — public_banners_banner2_ultrabook_laptop, public_banners_banner2_widescreen_monitor, public_banners_banner2_rgb_desktop_pc_tower [EXTRACTED 1.00]
- **NextGen Storefront Hero Banner Visual System** — public_banners_banner2_asymmetric_split_layout, public_banners_banner2_electric_blue_color_palette, public_banners_banner2_storefront_promo_purpose, public_banners_banner2_high_contrast_readability_rationale [INFERRED 0.85]
- **NextGen Ribbon N Emblem Composition** — public_logo_ribbon_n_monogram, public_logo_upward_arrow_accent, public_logo_orbital_swoosh_ring [EXTRACTED 1.00]
- **NextGen Smart Tech Stacked Vertical Brand Lockup** — public_logo_ribbon_n_monogram, public_logo_nextgen_wordmark, public_logo_smart_tech_tagline, public_logo_blue_gradient_palette [EXTRACTED 1.00]

## Communities (65 total, 7 thin omitted)

### Community 0 - "Auth UI & OTP Input"
Cohesion: 0.06
Nodes (43): DeviceCardProps, FloatingDevice(), TechDevicesBackdrop(), OtpInput(), commitSlots(), fillFromIndex(), focusBox(), handleChange() (+35 more)

### Community 1 - "Checkout & User Management"
Cohesion: 0.09
Nodes (48): PortalUsersView(), handleChangeRole(), handleConfirmLockToggle(), handleCreateUser(), loadStats(), loadUsers(), removeAccents(), authService (+40 more)

### Community 2 - "Package Dependencies Manifest"
Cohesion: 0.06
Nodes (42): dependencies, axios@^1.7.9, clsx@^2.1.1, lucide-react@^0.475.0, react@^18.3.1, react-dom@^18.3.1, react-router-dom@^7.1.5, tailwind-merge@^3.0.1 (+34 more)

### Community 3 - "Storefront Home & Mega Menu"
Cohesion: 0.12
Nodes (26): CategoryMegaMenu(), DEFAULT_PRICE_RANGES, PRICE_RANGES_BY_LEGACY_KEY, ProductCardProps, ProductCardSkeleton(), ProductCardSkeletonProps, HERO_BANNERS, HeroBannerSlide (+18 more)

### Community 4 - "Category Brands Junction Spec"
Cohesion: 0.07
Nodes (26): BrandResponse & BrandRequest DTOs, Brand.java (@ManyToMany categories), BrandMapper.java, BrandRepository.java, BrandsController.java (GET /api/v1/brands), CategoriesAndBrandsService.java, category_brands Junction Table (MySQL 8.0), Category Entity & CategoryRepository (+18 more)

### Community 5 - "Cart State & Voucher UI"
Cohesion: 0.12
Nodes (28): CartPage(), applyVoucherByCode(), handleApplyVoucher(), handleProceedToCheckout(), refreshValidVouchers(), cartService, CartStore, getSelectedStorageKey() (+20 more)

### Community 6 - "Support Tickets & Notifications"
Cohesion: 0.12
Nodes (17): normalizeTicketStatus(), SupportHistoryView(), handleCreateTicketSubmit(), loadTickets(), renderStatusBadge(), NotificationBell(), useStorefrontRevalidate(), UseStorefrontRevalidateOptions (+9 more)

### Community 7 - "Order Formatter & Test Utils"
Cohesion: 0.12
Nodes (23): calcAvailableQty(), calcCheckoutSubtotal(), calcSuggestedRefund(), calcVoucherPercentageDiscount(), canProceedToCheckout(), CartStockCheckItem, cleanLogNote(), FeaturedProductPricingInput (+15 more)

### Community 8 - "Product API DTO & Service"
Cohesion: 0.08
Nodes (27): AddAdminVariantPayload, ApiEnvelope, applyActivePromotionsToProducts(), BackendBrandDto, BackendBrandRefDto, BackendCategoryRefDto, BackendProductImageDto, BackendPromotionDto (+19 more)

### Community 9 - "App Routing & Error Boundary"
Cohesion: 0.12
Nodes (18): AccountPage, AdminLoadingFallback(), AdminPortalPage, App(), AppErrorBoundary, AuthPage, AuthSessionMonitor(), CartPage (+10 more)

### Community 10 - "Portal Mock Seed & Feedback"
Cohesion: 0.16
Nodes (25): AdminTicketsResponse, PORTAL_AUDIT_LOGS, PORTAL_BRANDS, PORTAL_CATEGORIES, PORTAL_FAQS, PORTAL_INVENTORY_ITEMS, PORTAL_PROMOTIONS, PORTAL_RETURN_REQUESTS (+17 more)

### Community 11 - "Design System Guidelines (DESIGN.md)"
Cohesion: 0.12
Nodes (24): Color System Tokens, @google/design.md Linter, Design System Known Gaps, Marketing Hero, Feature Cards & Footer Region, Meta Design Analysis (DESIGN.md), Top Navigation, Promo Banner & Breadcrumb, Optimistic VF Typography Hierarchy, PDP Gallery, Configurator & Sticky Purchase Rail (+16 more)

### Community 12 - "Product Card & Price Display"
Cohesion: 0.15
Nodes (16): FlashSaleCountdown, FlashSaleCountdownProps, PriceDisplay(), RatingStars(), ProductCard, ProductSpecsTable(), ProductDetailPage(), WishlistPage() (+8 more)

### Community 13 - "Promotion & Voucher Admin"
Cohesion: 0.13
Nodes (20): PromotionCampaignModalProps, ActivePromotion, ActivePromoVariant, AdminPromotionItem, AdminPromotionsPageResponse, AdminVoucherItem, AdminVouchersPageResponse, ApplyVoucherResponse (+12 more)

### Community 14 - "Local Shared Store State"
Cohesion: 0.09
Nodes (22): adjustments, auditLogs, categories, faqs, initialSeed, inventories, Listener, listeners (+14 more)

### Community 15 - "Common UI & Pagination"
Cohesion: 0.19
Nodes (13): lucide-react, react, TICKET_CATEGORIES, TicketDisplayStatus, RatingStarsProps, PortalPagination(), PortalPaginationProps, ProductImagesManagerProps (+5 more)

### Community 16 - "Flash Sale Hero Banners"
Cohesion: 0.15
Nodes (19): Trust Badge: Sản phẩm chính hãng (Authentic Products), Trust Badge: Hỗ trợ tận tâm (Dedicated Support), Percentage Discount Coupon Ticket Icons, Trust Badge: Giao hàng nhanh chóng (Fast Delivery), FLASH SALE Promotional Campaign and Vietnamese Tagline, FLASH SALE Campaign Headline with Lightning Bolt, NextGen Smart Tech Flash Sale Hero Banner, 3D Gold Lightning Bolt Speed and Deal Motif (+11 more)

### Community 17 - "Header Search & Compare Page"
Cohesion: 0.14
Nodes (13): Header(), ATTRIBUTE_LABELS, ComparePage(), CompareProductInput, CompareStore, initial, saveState(), useCompareStore (+5 more)

### Community 18 - "Admin Portal Shell & Tabs"
Cohesion: 0.14
Nodes (20): ADMIN_ONLY_TABS, AdminPortalPage(), ErrorBoundaryProps, ErrorBoundaryState, PortalAuditLogView, PortalBrandsView, PortalCategoriesView, PortalDashboardView (+12 more)

### Community 19 - "Laptop & PC Promo Banners"
Cohesion: 0.17
Nodes (17): Asymmetric Left-Copy / Right-Pedestal Hero Banner Layout, NextGen Laptop & PC Promo Banner, RGB Desktop PC Tower & Widescreen Monitor, Electric Blue, Neon Cyan & Ice-White Tech Palette, Value Pillar: Bền bỉ ổn định (Shield Checkmark Icon), Value Pillar: Hiệu năng mạnh mẽ (CPU Chip Icon), Value Pillar: Hỗ trợ chuyên nghiệp (Support Headset Icon), Value Pillar: Thiết kế hiện đại (Laptop Icon) (+9 more)

### Community 20 - "TypeScript Compiler Config"
Cohesion: 0.10
Nodes (19): compilerOptions, allowImportingTsExtensions, baseUrl, isolatedModules, jsx, lib, module, moduleResolution (+11 more)

### Community 21 - "Admin Products CRUD View"
Cohesion: 0.15
Nodes (12): createEmptyDraftVariant(), PortalProductsView(), focusAddField(), handleAddDraftVariant(), handleCreateProduct(), handleOpenAddModal(), handleOpenAddVariantInEdit(), handleProductThumbnailUpload() (+4 more)

### Community 22 - "Reviews & Tickets Service"
Cohesion: 0.13
Nodes (17): ModeratedReview, getStoredUser(), AdminReviewsQuery, AdminReviewsResponse, AdminTicketsQuery, CreateFaqPayload, CreateReviewPayload, CreateTicketPayload (+9 more)

### Community 23 - "Order API Service & Mapping"
Cohesion: 0.14
Nodes (16): ApiEnvelope, BackendOrderDto, BackendOrderItemDto, BackendShipmentTrackDto, BackendStatusHistoryDto, mapBackendOrderToFrontend(), OrderActionResult, orderService (+8 more)

### Community 24 - "Dashboard Reports & Payments"
Cohesion: 0.15
Nodes (15): AdminPaymentItem, AdminPaymentsResponse, CreatePaymentIntentPayload, paymentService, PaymentSummaryResponse, SimulateCallbackData, SimulateCallbackPayload, reportService (+7 more)

### Community 25 - "Portal Orders Pipeline View"
Cohesion: 0.12
Nodes (4): PortalOrdersView(), getEffectiveOrderStatus(), getShipmentForOrder(), resolveShipmentStatus()

### Community 26 - "API Client & Auth Refresh"
Cohesion: 0.15
Nodes (11): StockAdjustmentModalProps, apiClient, failedQueue, inventoryService, WishlistItem, WishlistResponse, wishlistService, WishlistToggleResponse (+3 more)

### Community 27 - "Order Return Eligibility Helpers"
Cohesion: 0.19
Nodes (16): checkIsReturnOrder(), checkItemMatchesReturn(), getItemReturnState(), getStatusBadge(), isItemReturnable(), ItemReturnInfo, ItemReturnStatus, matchOrderWithReturn() (+8 more)

### Community 28 - "Customer Order Tracking View"
Cohesion: 0.17
Nodes (9): OrderTrackingPage(), fetchOrder(), handleBackToList(), handleConfirmCancel(), handleConfirmReturn(), handleSearch(), handleSearchSubmit(), handleSelectOrderFromList() (+1 more)

### Community 29 - "Storefront Layout & Navigation"
Cohesion: 0.26
Nodes (8): react-router-dom, Footer(), MobileBottomNav(), PageContentSkeleton(), StorefrontLayout(), TICKER_ITEMS, TopNotificationBar(), getCategoryAccentClass()

### Community 30 - "Promotion Campaign Modal"
Cohesion: 0.15
Nodes (5): PromotionCampaignModal(), applyToFilteredVariants(), calcDiscountedPrice(), handleSubmit(), PortalPromotionsView()

### Community 31 - "Portal Categories Tree View"
Cohesion: 0.20
Nodes (11): flattenCategories(), generateSlug(), PortalCategoriesView(), confirmHideCategory(), getAncestorHiddenSet(), getDescendantIds(), findSubtree(), handleNameChange() (+3 more)

### Community 33 - "Product Specs Editor & Table"
Cohesion: 0.20
Nodes (5): ProductSpecsEditor(), ProductSpecsEditorProps, ProductSpecsTableProps, BackendProductDto, ProductSpecGroup

### Community 34 - "Product & Stock Adjustment"
Cohesion: 0.24
Nodes (11): StockAdjustmentModal(), handleSubmit(), DraftVariant, getSavedPausedVariantIds(), markVariantIndividuallyPaused(), handleConfirmReactivateProduct(), handleSaveProductEdit(), handleSaveVariantEdit() (+3 more)

### Community 35 - "Variant Schema & Selector"
Cohesion: 0.20
Nodes (9): VariantSelectorProps, mapApiProductToFrontend(), STANDARD_ACCESSORY_VARIANT_SCHEMA, STANDARD_LAPTOP_VARIANT_SCHEMA, STANDARD_PHONE_VARIANT_SCHEMA, STANDARD_TABLET_VARIANT_SCHEMA, variantSchemaService, ProductVariant (+1 more)

### Community 36 - "Order Status Pipeline Labels"
Cohesion: 0.23
Nodes (10): EXTRA_HISTORY_STATUS_LABELS, formatHistoryNote(), getHistoryStatusLabel(), PAYMENT_STATUS_MAP, SHIPMENT_STATUS_MAP, STATUS_PIPELINE, getOrderFormTypeLabel(), getOrderStatusLabel() (+2 more)

### Community 37 - "Portal Shipments Management View"
Cohesion: 0.29
Nodes (7): PortalShipmentsView(), getNextAllowedShipmentStatuses(), handleBulkUpdateShipments(), handleConfirmFailDelivery(), handleQuickTransition(), showNotification(), transitionShipmentOneStep()

### Community 38 - "NextGen Brand Logo Identity"
Cohesion: 0.29
Nodes (10): Navy, Royal Blue, and Luminous Cyan Color Palette, Square Stacked Brand Lockup for Digital and Web Presence, NextGen Smart Tech Brand Identity, NextGen Smart Tech Brand Logo, NextGen Italic Two-Tone Wordmark, Elliptical Orbital Swoosh Ring, 3D Folded Ribbon N Monogram, Smart Tech Spaced Tagline with Flanking Lines (+2 more)

### Community 39 - "Portal Auto Refresh Hook"
Cohesion: 0.24
Nodes (9): UsePortalAutoRefreshOptions, API_BASE_URL, EventListener, ManualRefreshListener, PortalConnectionState, portalRealtime, PortalRealtimeDomain, PortalRealtimeEvent (+1 more)

### Community 40 - "Audit Log View & Formatting"
Cohesion: 0.27
Nodes (8): usePortalAutoRefresh(), executeRefresh(), scheduleRefresh(), AUDIT_ACTION_OPTIONS, formatAuditDateTime(), PortalAuditLogView(), getAuditActionLabel(), getEntityNameLabel()

### Community 41 - "Portal Return Requests View"
Cohesion: 0.24
Nodes (5): PortalReturnRequestsView(), handleConfirmApprove(), handleConfirmInspect(), handleConfirmReject(), showNotification()

### Community 42 - "Inventory Service & Types"
Cohesion: 0.24
Nodes (10): InventoryDetailResponse, InventoryPageResponse, InventorySummary, InventoryTransactionsResponse, LowStockAlertItem, LowStockPageResponse, StockAdjustmentCreatedData, StockAdjustmentPayload (+2 more)

### Community 43 - "Currency Formatting & Modals"
Cohesion: 0.27
Nodes (6): PriceDisplayProps, formatVoucherDiscount(), OrderCancelModal(), PortalDashboardView(), handleApplyClearancePolicy(), formatVND()

### Community 44 - "Category API Service & Cache"
Cohesion: 0.29
Nodes (7): FlatCategoryItem, ApiResponse, categoriesCache, categoriesInflight, CategoryItem, CategoryPayload, categoryService

### Community 45 - "Portal FAQ Manager View"
Cohesion: 0.33
Nodes (8): formatFaqTopic(), PortalFaqManagerView(), handleDeleteFaq(), handleReorderFaq(), handleSaveFaq(), handleToggleVisibility(), loadFaqs(), showNotification()

### Community 46 - "Theme Toggle & Store"
Cohesion: 0.33
Nodes (7): ThemeToggle(), ThemeToggleProps, applyThemeToDOM(), getInitialTheme(), Theme, ThemeStore, useThemeStore

### Community 47 - "Product Catalog Filter Page"
Cohesion: 0.31
Nodes (7): getPriceRangesForCategory(), ProductListPage(), handleClearPrice(), handleSelectAllSubcategory(), handleToggleBrand(), setPriceRange(), updateParam()

### Community 48 - "Return Request Service"
Cohesion: 0.25
Nodes (7): AdminReturnsQuery, AdminReturnsResponse, CreateReturnRequestPayload, getInspectCache(), InspectReturnPayload, returnService, saveInspectCache()

### Community 49 - "Dynamic Variant Schema Inputs"
Cohesion: 0.29
Nodes (5): DynamicVariantData, DynamicVariantInputs(), DynamicVariantInputsProps, CompareRootCategoryDto, VariantSchemaField

### Community 50 - "Variant Selector Logic"
Cohesion: 0.61
Nodes (8): VariantSelector(), getVariantAvailableQty(), handleColorChange(), handleRamChange(), handleRomChange(), isVariantActive(), isVariantInStock(), pickBestVariant()

### Community 51 - "FAQ Support Topic Mapping"
Cohesion: 0.29
Nodes (5): FAQ_TOPIC_LABELS, FaqSupportPage(), formatFaqTopic(), FAQ_TOPIC_LABELS, faqService

### Community 52 - "Reviews & Tickets Admin Actions"
Cohesion: 0.36
Nodes (8): formatTicketDateTime(), isTicketRejected(), isTicketWaiting(), PortalReviewsTicketsView(), handleResolveTicket(), handleSendStoreReply(), handleToggleReviewStatus(), showToast()

### Community 53 - "Review Image Uploader"
Cohesion: 0.29
Nodes (4): ACCEPTED_TYPES, ReviewImageFile, ReviewImageUploader(), ReviewImageUploaderProps

### Community 54 - "Order Cancel & Refund Modals"
Cohesion: 0.38
Nodes (6): OrderCancelModalProps, PortalCancelOrderModal(), PortalCancelOrderModalProps, PortalRefundModal(), PortalRefundModalProps, OrderDetail

### Community 55 - "MinIO Product Images Manager"
Cohesion: 0.40
Nodes (3): ProductImagesManager(), handleFileUpload(), uploadToMinio()

### Community 56 - "Storefront Static Mock Data"
Cohesion: 0.33
Nodes (5): BRANDS, MOCK_FAQS, MOCK_ORDERS_DETAIL, MOCK_PRODUCTS, MOCK_REVIEWS

### Community 58 - "Audit Log Service & Types"
Cohesion: 0.50
Nodes (4): AdminAuditLogsQuery, AdminAuditLogsResponse, auditService, PortalAuditLog

### Community 59 - "Top Active Vouchers Selector"
Cohesion: 0.50
Nodes (3): parseVoucherBoundaryTime(), selectTopActiveVouchers(), isValid()

## Ambiguous Edges - Review These
- `Three-Smartphone Flagship Product Cluster` → `iPhone-Style Dynamic Island and Galaxy-Ultra-Style Camera Silhouettes`  [AMBIGUOUS]
  public/banners/banner1.png · relation: references
- `Three-Smartphone Flagship Product Cluster` → `Unlabeled Flagship Smartphone Models (Dynamic Island and Multi-Lens Rear Aesthetic)`  [AMBIGUOUS]
  public/banners/banner1.jpg · relation: references

## Knowledge Gaps
- **11 isolated node(s):** `@google/design.md Linter`, `migration_category_brands.sql`, `CategoryMegaMenu.tsx`, `Backend Stack (MySQL 8.0, Spring Boot 3, Hibernate / JPA)`, `LCP Hero Banner Preload (/banners/banner1.jpg)` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 384 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `formatVND()` connect `Currency Formatting & Modals` to `Auth UI & OTP Input`, `Checkout & User Management`, `Storefront Home & Mega Menu`, `Cart State & Voucher UI`, `Order Formatter & Test Utils`, `Product Card & Price Display`, `Promotion & Voucher Admin`, `Common UI & Pagination`, `Header Search & Compare Page`, `Admin Products CRUD View`, `Dashboard Reports & Payments`, `Portal Orders Pipeline View`, `Order Return Eligibility Helpers`, `Customer Order Tracking View`, `Promotion Campaign Modal`, `Product & Stock Adjustment`, `Variant Schema & Selector`, `Order Status Pipeline Labels`, `Portal Shipments Management View`, `Portal Return Requests View`, `Variant Selector Logic`, `Order Cancel & Refund Modals`?**
  _High betweenness centrality (0.101) - this node is a cross-community bridge._
- **What connects `@google/design.md Linter`, `migration_category_brands.sql`, `CategoryMegaMenu.tsx` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Auth UI & OTP Input` be split into smaller, more focused modules?**
  _Cohesion score 0.05505952380952381 - nodes in this community are weakly interconnected._
- **Why does `react` connect `Common UI & Pagination` to `Auth UI & OTP Input`, `Checkout & User Management`, `Package Dependencies Manifest`, `Storefront Home & Mega Menu`, `Category Brands Junction Spec`, `Cart State & Voucher UI`, `Support Tickets & Notifications`, `App Routing & Error Boundary`, `Product Card & Price Display`, `Promotion & Voucher Admin`, `Header Search & Compare Page`, `Admin Portal Shell & Tabs`, `Dashboard Reports & Payments`, `API Client & Auth Refresh`, `Order Return Eligibility Helpers`, `Storefront Layout & Navigation`, `Product Specs Editor & Table`, `Product & Stock Adjustment`, `Variant Schema & Selector`, `Order Status Pipeline Labels`, `Portal Auto Refresh Hook`, `Audit Log View & Formatting`, `Currency Formatting & Modals`, `Category API Service & Cache`, `Theme Toggle & Store`, `Dynamic Variant Schema Inputs`, `FAQ Support Topic Mapping`, `Review Image Uploader`, `Order Cancel & Refund Modals`, `Common Badge Component`, `Common Button Component`?**
  _High betweenness centrality (0.098) - this node is a cross-community bridge._
- **Should `Checkout & User Management` be split into smaller, more focused modules?**
  _Cohesion score 0.08646616541353383 - nodes in this community are weakly interconnected._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `Three-Smartphone Flagship Product Cluster` and `iPhone-Style Dynamic Island and Galaxy-Ultra-Style Camera Silhouettes`?**
  _Edge tagged AMBIGUOUS (relation: references) - confidence is low._
- **What is the exact relationship between `Three-Smartphone Flagship Product Cluster` and `Unlabeled Flagship Smartphone Models (Dynamic Island and Multi-Lens Rear Aesthetic)`?**
  _Edge tagged AMBIGUOUS (relation: references) - confidence is low._