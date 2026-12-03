# Graph Report - NextGent-Fontend  (2026-12-03)

## Corpus Check
- 153 files · ~219,467 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 2 file(s) not represented in the graph (top: .example 1, (none) 1)

## Summary
- 1269 nodes · 3151 edges · 70 communities (62 shown, 8 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 17 edges (avg confidence: 0.84)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- Voucher Cards & Checkout
- Unit Test Suite & Node Modules
- Doodle Crew Footer & Wordmark
- Portal Product Media & Variants
- Product Detail & Variant Selector
- Package Dependencies & Tooling
- App Routing & Page Shells
- Customer Support Ticket Flow
- Portal Orders & Fulfillment
- Product Cards & Rating UI
- Variant & Specs Editors
- Auth Service & Session Store
- Design System Documentation
- Legacy Shared Store State
- Category-Brand Mapping & Admin
- Portal Reviews & Ticket Moderation
- Portal Seed & Mock Data
- Admin Portal Shell & Realtime
- Auth Showcase & Visual Effects
- Review Image Upload Pipeline
- Header Mega Menu & Price Filters
- TypeScript & Vite Build Config
- Order Tracking & Timeline
- Promotions & Vouchers API
- Auth Form Inputs (OTP & Password)
- PortalOrdersView
- useDebounce
- PortalUsersView
- react-router-dom
- PortalPagination
- AccessibleModal
- MobileBottomNav
- AuthPage
- flattenCategories
- apiClient
- PriceDisplay
- PaymentLedgerModal
- PromotionCampaignModal
- grid-pulse
- PortalShipmentsView
- apiClient
- PortalRealtimeClient
- FlashSaleCountdown
- inventoryService
- AccountPage
- ComparePage
- PortalReturnRequestsView
- PortalShipmentsView
- slide-to-pay-button
- generateSlug
- BrandResponse & BrandRequest DTOs
- ThemeToggle
- FaqSupportPage
- formatFaqTopic
- getPriceRangesForCategory
- OtpInput
- formatTicketDateTime
- PortalUsersView
- animated-star-picker
- mockData
- PortalErrorBoundary
- handleAddToCart
- brandUtils
- TechDevicesBackdrop
- AmbientBackdrop
- Badge
- Button
- vite-env.d

## God Nodes (most connected - your core abstractions)
1. `react` - 80 edges
2. `lucide-react` - 53 edges
3. `formatVND()` - 50 edges
4. `useToastStore` - 46 edges
5. `OrderTrackingPage()` - 36 edges
6. `AccessibleModal()` - 35 edges
7. `PortalProductsView()` - 34 edges
8. `useAuthStore` - 34 edges
9. `PortalOrdersView()` - 30 edges
10. `react-router-dom` - 25 edges

## Surprising Connections (you probably didn't know these)
- `Vietnamese SEO & Viewport Metadata` --semantically_similar_to--> `robots.txt Global Crawler Allow Policy`  [INFERRED] [semantically similar]
  index.html → public/robots.txt
- `Category-Brands Junction Table Implementation Plan` --conceptually_related_to--> `NextGen Smart Tech Mobile Retail Storefront`  [INFERRED]
  docs/superpowers/plans/2026-11-19-category-brands-junction-table.md → README.md
- `Frontend Stack (React 19, TypeScript, Tailwind CSS)` --conceptually_related_to--> `NextGent-Fontend Tech Stack (React, TypeScript, Tailwind CSS, Vite, Zustand)`  [INFERRED]
  docs/superpowers/plans/2026-11-19-category-brands-junction-table.md → README.md
- `handleSubmit()` --calls--> `formatVND()`  [EXTRACTED]
  src/components/portal/PromotionCampaignModal.tsx → src/utils/orderFormatters.ts
- `handleAddNewAddress()` --calls--> `formatFullAddress()`  [EXTRACTED]
  src/pages/AccountPage.tsx → src/types/user.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Meta Commerce Visual Language Core** — design_color_tokens, design_dual_cta_pattern, design_optimistic_vf_typography, design_shape_and_radius_scale, design_elevation_and_depth [EXTRACTED 1.00]
- **Category-Brands Full-Stack Implementation Flow** — docs_superpowers_plans_2026_11_19_category_brands_junction_table_category_brands_table, docs_superpowers_plans_2026_11_19_category_brands_junction_table_brand_entity, docs_superpowers_plans_2026_11_19_category_brands_junction_table_brand_repository, docs_superpowers_plans_2026_11_19_category_brands_junction_table_categories_brands_service, docs_superpowers_plans_2026_11_19_category_brands_junction_table_brands_controller, src_services_brandservice, docs_superpowers_plans_2026_11_19_category_brands_junction_table_category_mega_menu, src_pages_portal_portalbrandsview [EXTRACTED 1.00]
- **Storefront Initial Render & SEO Pipeline** — index_seo_metadata, index_hero_banner_preload, index_async_inter_font, index_theme_init_script, index_root_mount_and_main_entry [EXTRACTED 1.00]

## Communities (70 total, 8 thin omitted)

### Community 0 - "Voucher Cards & Checkout"
Cohesion: 0.06
Nodes (70): ScallopedLeftEdge(), STATUS_STYLE_MAP, StatusIcon(), VoucherCard(), VoucherCardProps, handleSubmit(), CartPage(), applyVoucherByCode() (+62 more)

### Community 1 - "Unit Test Suite & Node Modules"
Cohesion: 0.07
Nodes (30): typescript@~5.6.3, typescript, mapBackendOrderToFrontend(), calcAvailableQty(), calcSuggestedRefund(), calcVoucherPercentageDiscount(), canProceedToCheckout(), CartStockCheckItem (+22 more)

### Community 2 - "Doodle Crew Footer & Wordmark"
Cohesion: 0.06
Nodes (35): NEXTGEN_CREW, ACCENT, Art, ART, clamp(), CrewKind, CrewMember, DEFAULT_ACTIONS (+27 more)

### Community 3 - "Portal Product Media & Variants"
Cohesion: 0.06
Nodes (28): DynamicVariantInputs(), handleFieldChange(), isNumericField(), ProductImagesManager(), handleFileUpload(), uploadToMinio(), ProductSpecsEditor(), createEmptyDraftVariant() (+20 more)

### Community 4 - "Product Detail & Variant Selector"
Cohesion: 0.07
Nodes (40): VariantSelector(), getVariantAvailableQty(), handleColorChange(), handleRamChange(), handleRomChange(), isVariantActive(), isVariantInStock(), pickBestVariant() (+32 more)

### Community 5 - "Package Dependencies & Tooling"
Cohesion: 0.07
Nodes (36): dependencies, axios@^1.7.9, lucide-react@^0.475.0, react@^18.3.1, react-dom@^18.3.1, react-router-dom@^7.1.5, zustand@^5.0.3, devDependencies (+28 more)

### Community 6 - "App Routing & Page Shells"
Cohesion: 0.09
Nodes (23): AccountPage, AdminLoadingFallback(), AdminPortalPage, App(), AppErrorBoundary, AuthPage, AuthSessionMonitor(), CartPage (+15 more)

### Community 7 - "Customer Support Ticket Flow"
Cohesion: 0.09
Nodes (22): normalizeTicketStatus(), SupportHistoryView(), handleCreateTicketSubmit(), loadTickets(), renderStatusBadge(), NotificationBell(), useStorefrontRevalidate(), UseStorefrontRevalidateOptions (+14 more)

### Community 8 - "Portal Orders & Fulfillment"
Cohesion: 0.09
Nodes (28): canAdminConfirmPayment(), EXTRA_HISTORY_STATUS_LABELS, formatHistoryNote(), getHistoryStatusLabel(), PAYMENT_STATUS_MAP, SHIPMENT_STATUS_MAP, STATUS_PIPELINE, ApiEnvelope (+20 more)

### Community 9 - "Product Cards & Rating UI"
Cohesion: 0.13
Nodes (22): PriceDisplay(), RatingStars(), RatingStarsProps, ProductCard, ProductCardProps, RatingDistributionCard(), RatingDistributionCardProps, STAR_OFFSETS (+14 more)

### Community 10 - "Variant & Specs Editors"
Cohesion: 0.11
Nodes (23): DynamicVariantData, DynamicVariantInputsProps, ProductSpecsEditorProps, ProductSpecsTable(), ProductSpecsTableProps, VariantSelectorProps, DraftSchemaField, FlatCategoryItem (+15 more)

### Community 11 - "Auth Service & Session Store"
Cohesion: 0.17
Nodes (28): authService, AuthStore, RegisterPayload, ApiResponse, AuthUserDTO, ChangePasswordRequest, ForgotPasswordData, ForgotPasswordRequest (+20 more)

### Community 12 - "Design System Documentation"
Cohesion: 0.12
Nodes (24): Color System Tokens, @google/design.md Linter, Design System Known Gaps, Marketing Hero, Feature Cards & Footer Region, Meta Design Analysis (DESIGN.md), Top Navigation, Promo Banner & Breadcrumb, Optimistic VF Typography Hierarchy, PDP Gallery, Configurator & Sticky Purchase Rail (+16 more)

### Community 13 - "Legacy Shared Store State"
Cohesion: 0.08
Nodes (23): adjustments, auditLogs, categories, faqs, initialSeed, inventories, Listener, listeners (+15 more)

### Community 14 - "Category-Brand Mapping & Admin"
Cohesion: 0.11
Nodes (19): CategoryMegaMenu.tsx, src/types/product.ts (Brand interface), BrandCategoryOption, flattenBrandCategories(), handleLogoFileSelect(), ApiResponse, BrandItem, BrandPayload (+11 more)

### Community 15 - "Portal Reviews & Ticket Moderation"
Cohesion: 0.13
Nodes (19): TICKET_CATEGORIES, TicketDisplayStatus, ModeratedReview, AdminReviewsQuery, AdminReviewsResponse, AdminTicketsQuery, AdminTicketsResponse, CreateFaqPayload (+11 more)

### Community 16 - "Portal Seed & Mock Data"
Cohesion: 0.18
Nodes (22): PORTAL_AUDIT_LOGS, PORTAL_BRANDS, PORTAL_CATEGORIES, PORTAL_FAQS, PORTAL_INVENTORY_ITEMS, PORTAL_PROMOTIONS, PORTAL_RETURN_REQUESTS, PORTAL_SHIPMENTS (+14 more)

### Community 17 - "Admin Portal Shell & Realtime"
Cohesion: 0.14
Nodes (20): ADMIN_ONLY_TABS, AdminPortalPage(), ErrorBoundaryProps, ErrorBoundaryState, PortalAuditLogView, PortalBrandsView, PortalCategoriesView, PortalDashboardView (+12 more)

### Community 18 - "Auth Showcase & Visual Effects"
Cohesion: 0.18
Nodes (12): lucide-react, react, AuthTechRoomShowcase, ProductImagesManagerProps, StockAdjustmentModal(), StockAdjustmentModalProps, FAQ_TOPIC_LABELS, inventoryService (+4 more)

### Community 19 - "Review Image Upload Pipeline"
Cohesion: 0.15
Nodes (16): ACCEPTED_TYPES, ReviewImageFile, ReviewImageUploader(), ReviewImageUploaderProps, checkIsReturnOrder(), checkItemMatchesReturn(), getItemReturnState(), getStatusBadge() (+8 more)

### Community 20 - "Header Mega Menu & Price Filters"
Cohesion: 0.17
Nodes (13): CategoryMegaMenu(), DEFAULT_PRICE_RANGES, PRICE_RANGES_BY_LEGACY_KEY, HomePage(), ActivePromotion, ValidVoucherItem, collectCategoryTreeIds(), visit() (+5 more)

### Community 21 - "TypeScript & Vite Build Config"
Cohesion: 0.10
Nodes (19): compilerOptions, allowImportingTsExtensions, baseUrl, isolatedModules, jsx, lib, module, moduleResolution (+11 more)

### Community 22 - "Order Tracking & Timeline"
Cohesion: 0.16
Nodes (10): OrderTrackingPage(), fetchOrder(), handleBackToList(), handleConfirmCancel(), handleConfirmReturn(), handleSearch(), handleSearchSubmit(), handleSelectOrderFromList() (+2 more)

### Community 23 - "Promotions & Vouchers API"
Cohesion: 0.15
Nodes (15): ActivePromoVariant, AdminPromotionItem, AdminPromotionsPageResponse, AdminVoucherItem, AdminVouchersPageResponse, ApplyVoucherResponse, CreatePromotionPayload, CreateVoucherPayload (+7 more)

### Community 24 - "Auth Form Inputs (OTP & Password)"
Cohesion: 0.17
Nodes (13): OtpInputProps, OtpInputStatus, PasswordInput(), PasswordInputProps, handleSaveProfile(), REG_FIELD_LABELS, RegFieldKey, EMAIL_REGEX (+5 more)

### Community 25 - "PortalOrdersView"
Cohesion: 0.14
Nodes (7): PortalOrdersView(), getEffectiveOrderStatus(), getShipmentForOrder(), handleBulkApprove(), handleBulkStepForward(), handleTransition(), resolveShipmentStatus()

### Community 26 - "useDebounce"
Cohesion: 0.21
Nodes (12): useDebounce(), usePortalAutoRefresh(), executeRefresh(), scheduleRefresh(), UsePortalAutoRefreshOptions, AUDIT_ACTION_OPTIONS, formatAuditDateTime(), PortalAuditLogView() (+4 more)

### Community 27 - "PortalUsersView"
Cohesion: 0.21
Nodes (14): removeAccents(), userService, AddressRequest, AdminUserDetail, AdminUserItem, AdminUsersPageData, AdminUserStats, CreateInternalUserRequest (+6 more)

### Community 28 - "react-router-dom"
Cohesion: 0.18
Nodes (9): react-router-dom, Footer(), spaLink(), Header(), MobileBottomNav(), PageContentSkeleton(), StorefrontLayout(), TICKER_ITEMS (+1 more)

### Community 29 - "PortalPagination"
Cohesion: 0.18
Nodes (10): PortalPagination(), PortalPaginationProps, AnimatedPagination(), AnimatedPaginationProps, computeSlots(), SlotAnim, SlotValue, formatTxnTime() (+2 more)

### Community 30 - "AccessibleModal"
Cohesion: 0.23
Nodes (12): AccessibleModal(), AccessibleModalProps, FOCUSABLE_SELECTOR, getFocusableElements(), modalStack, OrderCancelModal(), OrderCancelModalProps, PortalCancelOrderModal() (+4 more)

### Community 31 - "MobileBottomNav"
Cohesion: 0.23
Nodes (10): ACCESSORY_CONNECTION_TYPES, ApiResponse, categoriesCache, categoriesInflight, CategoryItem, categoryService, Brand, DEFAULT_ROOT_CATEGORIES (+2 more)

### Community 32 - "AuthPage"
Cohesion: 0.19
Nodes (10): AuthPage(), focusRegField(), getOtpSuccessBeatMs(), getRegisterErrors(), handleConfirmRegister(), handleInitiateLogin(), handleInitiateRegister(), handleResetPasswordSubmit() (+2 more)

### Community 33 - "flattenCategories"
Cohesion: 0.18
Nodes (13): flattenCategories(), generateSlug(), parseSelectOptions(), PortalCategoriesView(), confirmHideCategory(), getAncestorHiddenSet(), getDescendantIds(), findSubtree() (+5 more)

### Community 34 - "apiClient"
Cohesion: 0.16
Nodes (11): API_BASE_URL, clearSessionAndNotify(), getStoredUser(), refreshAccessToken(), RetryableRequestConfig, EventListener, ManualRefreshListener, PortalConnectionState (+3 more)

### Community 35 - "PriceDisplay"
Cohesion: 0.23
Nodes (9): PriceDisplayProps, PromotionCampaignModalProps, formatLocalIsoDate(), getPaymentSummaryRange(), PortalDashboardView(), handleApplyClearancePolicy(), productService, promotionService (+1 more)

### Community 36 - "PaymentLedgerModal"
Cohesion: 0.20
Nodes (12): PAYMENT_LEDGER_METHOD_OPTIONS, PAYMENT_LEDGER_STATUS_OPTIONS, PaymentLedgerModal(), PaymentLedgerModalProps, AdminPaymentItem, AdminPaymentsResponse, CreatePaymentIntentPayload, getLedgerStatusBadge() (+4 more)

### Community 37 - "PromotionCampaignModal"
Cohesion: 0.15
Nodes (7): PromotionCampaignModal(), applyToFilteredVariants(), calcDiscountedPrice(), handleSubmit(), PortalPromotionsView(), handleDeletePromotion(), handleTogglePromotion()

### Community 38 - "grid-pulse"
Cohesion: 0.22
Nodes (11): Cell, cn(), easeIn(), easeOut(), GridPulse(), GridPulseProps, TINTS, TINTS_DARK (+3 more)

### Community 39 - "PortalShipmentsView"
Cohesion: 0.19
Nodes (11): AdminShipmentsPageResponse, AdminShipmentSummary, BE_TO_FE_SHIPMENT_STATUS, FailDeliveryPayload, FE_TO_BE_SHIPMENT_STATUS, mapAdminShipmentDto(), mapShipmentStatus(), ShipmentMutationResponse (+3 more)

### Community 40 - "apiClient"
Cohesion: 0.14
Nodes (12): apiClient, AdminAuditLogsQuery, AdminAuditLogsResponse, auditService, reportService, RevenueAnalyticsResponse, RevenueBrandBreakdown, RevenueCategoryBreakdown (+4 more)

### Community 42 - "FlashSaleCountdown"
Cohesion: 0.21
Nodes (9): FlashSaleCountdown, FlashSaleCountdownProps, ProductCardSkeleton(), ProductCardSkeletonProps, BackendBannerDto, HERO_BANNERS, HeroBannerSlide, SECTION_META_BY_KEY (+1 more)

### Community 43 - "inventoryService"
Cohesion: 0.22
Nodes (11): InventoryPageResponse, InventorySummary, InventoryTransactionsResponse, LowStockAlertItem, LowStockPageResponse, StockAdjustmentCreatedData, StockAdjustmentPayload, PortalInventoryItem (+3 more)

### Community 44 - "AccountPage"
Cohesion: 0.18
Nodes (5): AccountPage(), handleAddNewAddress(), handleSaveEditAddress(), startEditAddress(), parseAddressComponents()

### Community 45 - "ComparePage"
Cohesion: 0.21
Nodes (7): ATTRIBUTE_LABELS, ComparePage(), CompareProductInput, CompareStore, initial, saveState(), useCompareStore

### Community 46 - "PortalReturnRequestsView"
Cohesion: 0.26
Nodes (9): PortalReturnRequestsView(), computeSuggestedRefund(), handleConfirmApprove(), handleConfirmInspect(), handleConfirmReject(), handleRestockQuantityChange(), handleStartApprove(), handleToggleRestockItem() (+1 more)

### Community 47 - "PortalShipmentsView"
Cohesion: 0.29
Nodes (7): PortalShipmentsView(), getNextAllowedShipmentStatuses(), handleBulkUpdateShipments(), handleConfirmFailDelivery(), handleQuickTransition(), showNotification(), transitionShipmentOneStep()

### Community 48 - "slide-to-pay-button"
Cohesion: 0.33
Nodes (9): SlideToPayButton(), finish(), go(), handleKeyDown(), handlePointerMove(), handlePointerUp(), paint(), resetSlider() (+1 more)

### Community 49 - "generateSlug"
Cohesion: 0.31
Nodes (10): generateSlug(), PortalBrandsView(), handleDeleteBrand(), handleNameChange(), handleOpenEditModal(), handleQuickDeleteLogo(), handleRemoveLogo(), handleSaveBrand() (+2 more)

### Community 50 - "BrandResponse & BrandRequest DTOs"
Cohesion: 0.28
Nodes (9): BrandResponse & BrandRequest DTOs, Brand.java (@ManyToMany categories), BrandMapper.java, BrandRepository.java, BrandsController.java (GET /api/v1/brands), CategoriesAndBrandsService.java, category_brands Junction Table (MySQL 8.0), Category Entity & CategoryRepository (+1 more)

### Community 51 - "ThemeToggle"
Cohesion: 0.33
Nodes (7): ThemeToggle(), ThemeToggleProps, applyThemeToDOM(), getInitialTheme(), Theme, ThemeStore, useThemeStore

### Community 52 - "FaqSupportPage"
Cohesion: 0.25
Nodes (7): FAQ_TOPIC_LABELS, FaqSupportPage(), formatFaqTopic(), FaqGroupItem, faqService, sharedStore, PortalFaqItem

### Community 53 - "formatFaqTopic"
Cohesion: 0.28
Nodes (5): formatFaqTopic(), PortalFaqManagerView(), handleDeleteFaq(), handleSaveFaq(), showNotification()

### Community 54 - "getPriceRangesForCategory"
Cohesion: 0.31
Nodes (7): getPriceRangesForCategory(), ProductListPage(), handleClearPrice(), handleSelectAllSubcategory(), handleToggleBrand(), setPriceRange(), updateParam()

### Community 55 - "OtpInput"
Cohesion: 0.50
Nodes (7): OtpInput(), commitSlots(), fillFromIndex(), focusBox(), handleChange(), handleKeyDown(), handlePaste()

### Community 56 - "formatTicketDateTime"
Cohesion: 0.36
Nodes (8): formatTicketDateTime(), isTicketWaiting(), mapModeratedReviews(), PortalReviewsTicketsView(), handleResolveTicket(), handleSendStoreReply(), handleToggleReviewStatus(), showToast()

### Community 57 - "PortalUsersView"
Cohesion: 0.46
Nodes (6): PortalUsersView(), handleChangeRole(), handleConfirmLockToggle(), handleCreateUser(), loadStats(), loadUsers()

### Community 58 - "animated-star-picker"
Cohesion: 0.33
Nodes (5): AnimatedStarPicker(), AnimatedStarPickerProps, COLORS, SPARK_ANGLES, WORDS

### Community 59 - "mockData"
Cohesion: 0.33
Nodes (5): BRANDS, MOCK_FAQS, MOCK_ORDERS_DETAIL, MOCK_PRODUCTS, MOCK_REVIEWS

### Community 61 - "handleAddToCart"
Cohesion: 0.70
Nodes (4): handleAddToCart(), findVisibleCartTarget(), flyToCart(), triggerCartHit()

### Community 62 - "brandUtils"
Cohesion: 0.50
Nodes (4): buildStorageUrl(), MINIO_BRAND_LOGOS, resolveBrandLogo(), STORAGE_BASE_URL

### Community 63 - "TechDevicesBackdrop"
Cohesion: 0.67
Nodes (3): DeviceCardProps, FloatingDevice(), TechDevicesBackdrop()

## Knowledge Gaps
- **6 isolated node(s):** `@google/design.md Linter`, `migration_category_brands.sql`, `CategoryMegaMenu.tsx`, `Backend Stack (MySQL 8.0, Spring Boot 3, Hibernate / JPA)`, `LCP Hero Banner Preload (/banners/banner1.jpg)` (+1 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 447 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **8 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `Auth Showcase & Visual Effects` to `Voucher Cards & Checkout`, `Doodle Crew Footer & Wordmark`, `Package Dependencies & Tooling`, `App Routing & Page Shells`, `Customer Support Ticket Flow`, `Portal Orders & Fulfillment`, `Product Cards & Rating UI`, `Variant & Specs Editors`, `Category-Brand Mapping & Admin`, `Portal Reviews & Ticket Moderation`, `Admin Portal Shell & Realtime`, `Review Image Upload Pipeline`, `Header Mega Menu & Price Filters`, `Auth Form Inputs (OTP & Password)`, `useDebounce`, `PortalUsersView`, `react-router-dom`, `PortalPagination`, `AccessibleModal`, `MobileBottomNav`, `PriceDisplay`, `PaymentLedgerModal`, `grid-pulse`, `PortalShipmentsView`, `FlashSaleCountdown`, `ComparePage`, `slide-to-pay-button`, `ThemeToggle`, `FaqSupportPage`, `animated-star-picker`, `TechDevicesBackdrop`, `AmbientBackdrop`, `Badge`, `Button`?**
  _High betweenness centrality (0.183) - this node is a cross-community bridge._
- **What connects `@google/design.md Linter`, `migration_category_brands.sql`, `CategoryMegaMenu.tsx` to the rest of the system?**
  _6 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Voucher Cards & Checkout` be split into smaller, more focused modules?**
  _Cohesion score 0.056022408963585436 - nodes in this community are weakly interconnected._
- **Why does `useToastStore` connect `Auth Showcase & Visual Effects` to `Voucher Cards & Checkout`, `Portal Product Media & Variants`, `App Routing & Page Shells`, `Customer Support Ticket Flow`, `Portal Orders & Fulfillment`, `Product Cards & Rating UI`, `Variant & Specs Editors`, `Category-Brand Mapping & Admin`, `Portal Reviews & Ticket Moderation`, `Review Image Upload Pipeline`, `Header Mega Menu & Price Filters`, `Order Tracking & Timeline`, `Auth Form Inputs (OTP & Password)`, `PortalUsersView`, `react-router-dom`, `PortalPagination`, `AuthPage`, `flattenCategories`, `PriceDisplay`, `PortalShipmentsView`, `AccountPage`, `ComparePage`, `generateSlug`?**
  _High betweenness centrality (0.074) - this node is a cross-community bridge._
- **Should `Unit Test Suite & Node Modules` be split into smaller, more focused modules?**
  _Cohesion score 0.06775510204081632 - nodes in this community are weakly interconnected._
- **Why does `formatVND()` connect `PriceDisplay` to `Voucher Cards & Checkout`, `Unit Test Suite & Node Modules`, `Portal Product Media & Variants`, `Product Detail & Variant Selector`, `Portal Orders & Fulfillment`, `Product Cards & Rating UI`, `Variant & Specs Editors`, `Auth Showcase & Visual Effects`, `Review Image Upload Pipeline`, `Header Mega Menu & Price Filters`, `Order Tracking & Timeline`, `PortalOrdersView`, `useDebounce`, `react-router-dom`, `AccessibleModal`, `PaymentLedgerModal`, `PromotionCampaignModal`, `PortalShipmentsView`, `FlashSaleCountdown`, `ComparePage`, `PortalReturnRequestsView`, `PortalShipmentsView`?**
  _High betweenness centrality (0.069) - this node is a cross-community bridge._
- **Should `Doodle Crew Footer & Wordmark` be split into smaller, more focused modules?**
  _Cohesion score 0.0563265306122449 - nodes in this community are weakly interconnected._