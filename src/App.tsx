import { useState, useEffect, useRef } from 'react';
import { flushSync } from 'react-dom';
import { languageStorageKey, readLanguage, type Language, type LocalizedText, type Translate } from './i18n';
import type { CardModel, CardType, GenerationConfig, PostCopy, ReferenceImage } from './types';
import { UI_THEMES, type UiTheme } from './uiThemes';
import { generateXiaohongshuContent, regenerateSingleCard, createNewCardTemplate, newCardId, referenceImageSource } from './services/aiGenerator';
import { Sidebar } from './components/Sidebar';
import { CardView } from './components/CardView';
import { CopywritingSection } from './components/CopywritingSection';
import { exportAllCardsAsZip, exportCardAsPng } from './utils/exportHelper';
import { 
  Download, 
  Archive, 
  ChevronLeft, 
  ChevronRight, 
  Grid, 
  SlidersHorizontal,
  Sparkles,
  Info,
  Palette,
  Check,
  Plus,
  RefreshCw,
  Smartphone,
  Monitor,
  Apple,
  X
} from 'lucide-react';

export default function App() {
  const [language, setLanguage] = useState<Language>(readLanguage);
  const t: Translate = (chinese, english) => language === 'en' ? english : chinese;
  const [config, setConfig] = useState<GenerationConfig>({
    topic: 'iPhone 16 与 15 深度测评对比',
    details: '侧重日常续航、发热温控与手感，给出明确避坑建议和红黑榜清单',
    category: 'tech',
    theme: 'rose',
    cardCount: 5,
    authorName: '数码避坑研究所',
  });

  const [uiThemeKey, setUiThemeKey] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('redcard_ui_theme');
      return saved && Object.hasOwn(UI_THEMES, saved) ? saved : 'dark-red';
    } catch {
      return 'dark-red';
    }
  });

  const [showThemePicker, setShowThemePicker] = useState(false);
  const [showAddCardMenu, setShowAddCardMenu] = useState(false);
  const [showInstallModal, setShowInstallModal] = useState(false);
  const [downloadPlatform, setDownloadPlatform] = useState<'win' | 'mac' | 'mobile'>('win');
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const themePickerRef = useRef<HTMLDivElement>(null);
  const addCardMenuRef = useRef<HTMLDivElement>(null);

  const currentUiTheme: UiTheme = UI_THEMES[uiThemeKey] || UI_THEMES['dark-red'];
  const colors = currentUiTheme.colors;

  const [referenceImages, setReferenceImages] = useState<ReferenceImage[]>([]);
  const [copy, setCopy] = useState<PostCopy | null>(null);
  const [cards, setCards] = useState<CardModel[]>([]);
  const [activeCardIndex, setActiveCardIndex] = useState(0);
  const [viewMode, setViewMode] = useState<'focus' | 'grid'>('focus');
  const [isGenerating, setIsGenerating] = useState(false);
  const [regeneratingCardId, setRegeneratingCardId] = useState<string | null>(null);
  const [exportProgress, setExportProgress] = useState<LocalizedText | null>(null);
  const [exportCards, setExportCards] = useState<CardModel[]>([]);
  const [operationMessage, setOperationMessage] = useState<LocalizedText | null>(null);
  const generationInProgress = useRef(false);
  const regenerationInProgress = useRef(false);
  const draggedCardId = useRef<string | null>(null);

  useEffect(() => {
    document.documentElement.lang = language;
    document.title = language === 'en'
      ? 'Xiaohongshu Carousel Studio - RedCard Studio'
      : '小红书干货/测评图文生成器 - RedCard Studio';
    try {
      localStorage.setItem(languageStorageKey, language);
    } catch {
      // The current session can still switch languages without storage.
    }
  }, [language]);

  useEffect(() => {
    handleGenerate();

    const handleBeforeInstall = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
  }, []);

  const handleInstallClick = () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      deferredPrompt.userChoice.then(() => {
        setDeferredPrompt(null);
      });
    } else {
      setShowInstallModal(true);
    }
  };

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (themePickerRef.current && !themePickerRef.current.contains(e.target as Node)) {
        setShowThemePicker(false);
      }
      if (addCardMenuRef.current && !addCardMenuRef.current.contains(e.target as Node)) {
        setShowAddCardMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelectUiTheme = (key: string) => {
    setUiThemeKey(key);
    try {
      localStorage.setItem('redcard_ui_theme', key);
    } catch {
      // 存储不可用时仍然允许在当前窗口切换主题。
    }
    setShowThemePicker(false);
  };

  const handleGenerate = async () => {
    if (generationInProgress.current || regenerationInProgress.current) return;
    generationInProgress.current = true;
    setIsGenerating(true);
    setOperationMessage(null);
    try {
      const result = await generateXiaohongshuContent(config, referenceImages);
      setCopy(result.copy);
      setCards(result.cards);
      setActiveCardIndex(0);
      setOperationMessage(result.notice ? [result.notice, result.noticeEnglish ?? result.notice] : null);
    } catch (err) {
      console.error('生成失败:', err);
      setOperationMessage(['生成失败，请重试。', 'Generation failed. Try again.']);
    } finally {
      generationInProgress.current = false;
      setIsGenerating(false);
    }
  };

  const handleAddImage = (img: ReferenceImage) => {
    setReferenceImages(prev => [...prev, img]);
    setConfig(prev => prev.selectedImageId ? prev : { ...prev, selectedImageId: img.id });
    setCards(prev => prev.map(card => card.type === 'cover' && !card.heroImage
      ? { ...card, heroImage: referenceImageSource(img), heroReferenceId: img.id }
      : card));
  };

  const handleUpdateImage = (updated: ReferenceImage) => {
    setReferenceImages(prev => prev.map(item => item.id === updated.id ? updated : item));
    setCards(prev => prev.map(card => card.heroReferenceId === updated.id
      ? { ...card, heroImage: referenceImageSource(updated) }
      : card));
  };

  const handleRemoveImage = (id: string) => {
    const remaining = referenceImages.filter(image => image.id !== id);
    setReferenceImages(remaining);
    const replacement = remaining.find(image => image.id === config.selectedImageId) ?? remaining[0];
    setConfig(prev => prev.selectedImageId === id ? { ...prev, selectedImageId: replacement?.id } : prev);
    setCards(prev => prev.map(card => card.heroReferenceId === id
      ? { ...card, heroImage: referenceImageSource(replacement), heroReferenceId: replacement?.id }
      : card));
  };

  const handleUpdateCard = (updated: CardModel) => {
    setCards(prev => prev.map(c => (c.id === updated.id ? updated : c)));
  };

  // ===== 进阶空间 2: 卡片自由编排与管理 (Deck Orchestrator) =====
  
  // 1. 新增指定类型的卡片
  const handleAddNewCard = (type: CardType) => {
    const selectedImg = referenceImages.find(img => img.id === config.selectedImageId);
    const heroImg = referenceImageSource(selectedImg);
    const newCard = {
      ...createNewCardTemplate(type, cards.length, config, heroImg),
      heroReferenceId: type === 'cover' ? selectedImg?.id : undefined,
    };
    
    const updatedCards = [...cards, newCard].map((c, idx, arr) => ({
      ...c,
      pageNum: idx + 1,
      totalPages: arr.length
    }));
    
    setCards(updatedCards);
    setActiveCardIndex(updatedCards.length - 1);
    setShowAddCardMenu(false);
  };

  // 2. 删除卡片
  const handleDeleteCard = (cardId: string) => {
    if (cards.length <= 1) return;
    const deletedIndex = cards.findIndex(card => card.id === cardId);
    if (deletedIndex < 0) return;
    const filtered = cards.filter(c => c.id !== cardId).map((c, idx, arr) => ({
      ...c,
      pageNum: idx + 1,
      totalPages: arr.length
    }));
    setCards(filtered);
    setActiveCardIndex(index => Math.min(index - Number(deletedIndex < index), filtered.length - 1));
  };

  // 3. 复制卡片
  const handleDuplicateCard = (cardId: string) => {
    const targetIdx = cards.findIndex(c => c.id === cardId);
    if (targetIdx === -1) return;
    const target = cards[targetIdx];
    const cloned: CardModel = {
      ...JSON.parse(JSON.stringify(target)),
      id: newCardId()
    };
    const nextList = [...cards];
    nextList.splice(targetIdx + 1, 0, cloned);
    const renumbered = nextList.map((c, idx, arr) => ({
      ...c,
      pageNum: idx + 1,
      totalPages: arr.length
    }));
    setCards(renumbered);
    setActiveCardIndex(targetIdx + 1);
  };

  // 4. 移动卡片 (调整顺序)
  const handleMoveCard = (cardId: string, direction: 'prev' | 'next') => {
    const idx = cards.findIndex(c => c.id === cardId);
    if (idx === -1) return;
    moveCard(idx, idx + (direction === 'prev' ? -1 : 1));
  };

  const moveCard = (idx: number, targetIdx: number) => {
    if (idx < 0 || idx === targetIdx || targetIdx < 0 || targetIdx >= cards.length) return;
    const nextList = [...cards];
    const [moved] = nextList.splice(idx, 1);
    nextList.splice(targetIdx, 0, moved);

    const renumbered = nextList.map((c, i, arr) => ({
      ...c,
      pageNum: i + 1,
      totalPages: arr.length
    }));
    setCards(renumbered);
    setActiveCardIndex(targetIdx);
  };

  // 5. 单页局部重新生成
  const handleRegenerateSingleCard = async (cardId: string) => {
    const target = cards.find(c => c.id === cardId);
    if (!target || generationInProgress.current || regenerationInProgress.current) return;
    regenerationInProgress.current = true;
    setOperationMessage(null);
    setRegeneratingCardId(cardId);
    try {
      const { card, notice, noticeEnglish } = await regenerateSingleCard(target, config, referenceImages);
      setCards(prev => prev.map(c => c.id === cardId ? {
        ...card, pageNum: c.pageNum, totalPages: c.totalPages, theme: c.theme, footerAuthor: c.footerAuthor,
        heroImage: c.heroImage, heroReferenceId: c.heroReferenceId,
      } : c));
      setOperationMessage(notice ? [notice, noticeEnglish ?? notice] : null);
    } catch (err) {
      console.error('单卡重生失败:', err);
      setOperationMessage(['这张卡片重新生成失败，请重试。', 'Could not regenerate this card. Try again.']);
    } finally {
      regenerationInProgress.current = false;
      setRegeneratingCardId(null);
    }
  };

  // 导出单张
  const handleExportSingle = async () => {
    const current = cards[activeCardIndex];
    if (!current || exportCards.length > 0) return;
    setOperationMessage(null);
    flushSync(() => setExportCards([current]));
    try {
      await exportCardAsPng(current.id, `小红书卡片_P${activeCardIndex + 1}_${current.title.slice(0, 10)}`);
    } catch (err) {
      console.error('单张导出失败:', err);
      setOperationMessage(['图片导出失败，请重试。', 'Could not export the image. Try again.']);
    } finally {
      setExportCards([]);
    }
  };

  // 批量打包 ZIP
  const handleExportZip = async () => {
    if (cards.length === 0 || exportCards.length > 0) return;
    setOperationMessage(null);
    flushSync(() => setExportCards(cards));
    setExportProgress(['正在打包渲染中...', 'Preparing ZIP…']);
    try {
      await exportAllCardsAsZip(cards, config.topic, (curr, total) => {
        setExportProgress([`正在渲染第 ${curr}/${total} 张高清卡片...`, `Rendering card ${curr} of ${total}…`]);
      });
    } catch (err) {
      console.error('打包下载失败:', err);
      setOperationMessage(['ZIP 导出失败，请重试。', 'Could not export the ZIP file. Try again.']);
    } finally {
      setExportProgress(null);
      setExportCards([]);
    }
  };

  const handleConfigChange = (newConfig: GenerationConfig) => {
    setConfig(newConfig);
    if (newConfig.selectedImageId !== config.selectedImageId) {
      const selected = referenceImages.find(image => image.id === newConfig.selectedImageId);
      setCards(prev => prev.map(card => card.type === 'cover'
        ? { ...card, heroImage: referenceImageSource(selected), heroReferenceId: selected?.id }
        : card));
    }
    if (newConfig.theme !== config.theme) {
      setCards(prev => prev.map(c => ({ ...c, theme: newConfig.theme })));
    }
    if (newConfig.authorName !== config.authorName) {
      setCards(prev => prev.map(c => ({ ...c, footerAuthor: `@${newConfig.authorName}` })));
    }
  };

  const newCardTypeOptions: { type: CardType; label: string; desc: string; icon: string }[] = [
    { type: 'cover', label: t('封面卡', "Cover card"), desc: t('主题标题与参考图片', "Topic title and reference image"), icon: '📕' },
    { type: 'radar', label: t('📊 五维雷达评分卡', "Five-axis radar chart"), desc: t('纯矢量多边形综合打分', "Compare scores across five dimensions"), icon: '📊' },
    { type: 'ingredient', label: t('💄 美妆成分分析卡', "Ingredient analysis"), desc: t('活性物配比与安全信号灯', "Active ingredients and safety indicators"), icon: '🧪' },
    { type: 'quote', label: t('📖 读书思维金句卡', "Book quote"), desc: t('大字原著金句与三层认知框架', "A featured quote with three takeaways"), icon: '📖' },
    { type: 'comparison', label: t('⚖️ 核心参数对决卡', "Side-by-side comparison"), desc: t('双栏高亮PK对比表格', "Highlight differences in a two-column table"), icon: '⚖️' },
    { type: 'detail', label: t('🔍 关键细节拆解卡', "Key details"), desc: t('警示提示框与三大避坑要点', "A warning and three points to check"), icon: '🔍' },
    { type: 'verdict', label: t('🎯 选购决策红黑榜', "Buying verdict"), desc: t('闭眼入 vs 劝退组对照表', "Who should buy and who should skip"), icon: '🎯' },
    { type: 'outro', label: t('📌 互动课代表结语卡', "Wrap-up card"), desc: t('终极行动清单与点赞引导', "Action checklist and discussion prompt"), icon: '📌' },
  ];

  return (
    <div
      className="flex flex-col lg:flex-row min-h-dvh lg:h-dvh w-full lg:overflow-hidden transition-colors duration-300 font-sans"
      style={{
        backgroundColor: colors.appBg,
        color: colors.text,
      }}
    >
      {/* 左侧控制栏 */}
      <Sidebar
        t={t}
        language={language}
        onChangeLanguage={setLanguage}
        config={config}
        onChangeConfig={handleConfigChange}
        referenceImages={referenceImages}
        onAddImage={handleAddImage}
        onRemoveImage={handleRemoveImage}
        onUpdateImage={handleUpdateImage}
        onGenerate={handleGenerate}
        isGenerating={isGenerating}
        uiTheme={currentUiTheme}
      />

      {/* 右侧主工作区 */}
      <main className="flex-1 min-w-0 flex flex-col lg:h-full">
        {/* 顶部操作工具条 */}
        <header
          className="min-h-14 px-3 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0 backdrop-blur-md transition-colors duration-300 relative z-30"
          style={{
            backgroundColor: colors.headerBg,
            borderColor: colors.border,
            borderBottomWidth: '1px',
            borderBottomStyle: 'solid',
          }}
        >
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-bold flex items-center gap-1.5" style={{ color: colors.text }}>
              <Sparkles className="w-4 h-4" style={{ color: colors.accent }} />
              <span>{t(`3:4 比例画布 (${cards.length} 页)`, `3:4 canvas (${cards.length} ${cards.length === 1 ? "page" : "pages"})`)}</span>
            </span>

            {/* 新增卡片下拉菜单 */}
            <div className="relative" ref={addCardMenuRef}>
              <button
                onClick={() => setShowAddCardMenu(!showAddCardMenu)}
                className="flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full border transition active:scale-95 shadow-sm"
                style={{
                  backgroundColor: colors.accentLight,
                  borderColor: colors.accent,
                  color: colors.accent
                }}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t("添加新卡片", "Add card")}</span>
              </button>

              {showAddCardMenu && (
                <div
                  className="absolute left-0 top-9 w-64 rounded-2xl shadow-2xl p-2 border z-50 space-y-1 backdrop-blur-lg"
                  style={{
                    backgroundColor: colors.panelBg,
                    borderColor: colors.border,
                    color: colors.text
                  }}
                >
                  <div className="text-[10px] font-bold px-2.5 py-1 text-slate-400 border-b border-slate-700/40">
                    {t("选择要插入的卡片模板", "Choose a card template")}
                  </div>
                  {newCardTypeOptions.map((opt) => (
                    <div
                      key={opt.type}
                      onClick={() => handleAddNewCard(opt.type)}
                      className="flex items-center gap-2.5 p-2 rounded-xl text-xs cursor-pointer hover:bg-slate-700/20 transition"
                    >
                      <span className="text-base">{opt.icon}</span>
                      <div>
                        <div className="font-bold">{opt.label}</div>
                        <div className="text-[10px]" style={{ color: colors.textMuted }}>{opt.desc}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div
              className="hidden xl:flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-full border transition-colors"
              style={{
                backgroundColor: colors.inputBg,
                borderColor: colors.border,
                color: colors.textMuted
              }}
            >
              <Info className="w-3.5 h-3.5" />
              <span>{t("平铺全览支持拖动排序", "Drag to reorder in grid view")}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* 跨端下载/安装应用按钮 */}
            <button
              onClick={() => setShowInstallModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition hover:opacity-90 active:scale-95 shadow-xs"
              style={{
                backgroundColor: colors.accentLight,
                borderColor: colors.accent,
                color: colors.accent
              }}
              title={t("下载客户端 / 跨端安装 (Windows / Mac / 移动端)", "Download or install for Windows, Mac, or mobile")}
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t("下载客户端 / 跨端安装", "Download and install")}</span>
            </button>

            {/* 界面配色选择器 */}
            <div className="relative" ref={themePickerRef}>
              <button
                onClick={() => setShowThemePicker(!showThemePicker)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition"
                style={{
                  backgroundColor: colors.inputBg,
                  borderColor: colors.border,
                  color: colors.textSecondary
                }}
              >
                <Palette className="w-3.5 h-3.5" style={{ color: colors.accent }} />
                <span>{t("界面配色:", "Theme:")} {t(currentUiTheme.name, currentUiTheme.nameEnglish)}</span>
              </button>

              {showThemePicker && (
                <div
                  className="absolute right-0 top-11 w-56 rounded-2xl shadow-2xl p-2.5 border z-50 space-y-1 backdrop-blur-lg"
                  style={{
                    backgroundColor: colors.panelBg,
                    borderColor: colors.border,
                    color: colors.text
                  }}
                >
                  <div className="text-[11px] font-bold px-2.5 py-1.5 mb-1 border-b" style={{ borderColor: colors.border, color: colors.textMuted }}>
                    {t("切换应用界面配色方案", "Choose an interface theme")}
                  </div>
                  {Object.values(UI_THEMES).map((th) => {
                    const isSelected = th.id === uiThemeKey;
                    return (
                      <div
                        key={th.id}
                        onClick={() => handleSelectUiTheme(th.id)}
                        className="flex items-center justify-between px-3 py-2 rounded-xl text-xs cursor-pointer transition"
                        style={{
                          backgroundColor: isSelected ? colors.accentLight : 'transparent',
                          color: isSelected ? colors.accent : colors.text,
                          fontWeight: isSelected ? 700 : 500
                        }}
                      >
                        <div className="flex items-center gap-2.5">
                          <span
                            className="w-4 h-4 rounded-full border shadow-sm shrink-0"
                            style={{
                              backgroundColor: th.preview,
                              borderColor: th.colors.borderSubtle
                            }}
                          />
                          <span>{th.emoji} {t(th.name, th.nameEnglish)}</span>
                        </div>
                        {isSelected && <Check className="w-4 h-4 shrink-0" style={{ color: colors.accent }} />}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 视图切换 */}
            <div
              className="flex items-center p-1 rounded-xl border text-xs"
              style={{ backgroundColor: colors.inputBg, borderColor: colors.border }}
            >
              <button
                onClick={() => setViewMode('focus')}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg transition"
                style={{
                  backgroundColor: viewMode === 'focus' ? colors.sidebarBg : 'transparent',
                  color: viewMode === 'focus' ? colors.text : colors.textMuted,
                  fontWeight: viewMode === 'focus' ? 700 : 500,
                  boxShadow: viewMode === 'focus' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none'
                }}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>{t("焦点轮播", "Focus")}</span>
              </button>
              <button
                onClick={() => setViewMode('grid')}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg transition"
                style={{
                  backgroundColor: viewMode === 'grid' ? colors.sidebarBg : 'transparent',
                  color: viewMode === 'grid' ? colors.text : colors.textMuted,
                  fontWeight: viewMode === 'grid' ? 700 : 500,
                  boxShadow: viewMode === 'grid' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none'
                }}
              >
                <Grid className="w-3.5 h-3.5" />
                <span>{t("平铺全览", "Grid")}</span>
              </button>
            </div>

            {/* 单张下载 */}
            <button
              onClick={handleExportSingle}
              disabled={cards.length === 0 || exportCards.length > 0}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition"
              style={{
                backgroundColor: colors.inputBg,
                borderColor: colors.border,
                color: colors.textSecondary
              }}
              title={t("下载当前卡片高清图", "Download the current card as a high-resolution image")}
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t("导出单张", "Export image")}</span>
            </button>

            {/* 一键打包 ZIP 下载 */}
            <button
              onClick={handleExportZip}
              disabled={cards.length === 0 || exportCards.length > 0}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition shadow-sm disabled:opacity-50 active:scale-95"
              style={{
                background: colors.btnPrimary,
                color: colors.btnPrimaryText,
              }}
            >
              <Archive className="w-3.5 h-3.5" />
              <span>{exportProgress ? t(...exportProgress) : t(`打包 ${cards.length} 张卡片 (ZIP)`, `Export ${cards.length} cards (ZIP)`)}</span>
            </button>
          </div>
        </header>

        {operationMessage && (
          <p role="status" className="px-4 py-2 shrink-0 text-sm" style={{ color: colors.textSecondary }}>
            {t(...operationMessage)}
          </p>
        )}

        {/* 内容展示区 */}
        <div className="flex-1 min-h-0 grid grid-cols-1 xl:grid-cols-12 lg:overflow-auto">
          {/* 左侧：3:4 卡片预览区 (占 7 列) */}
          <div
            className="xl:col-span-7 flex flex-col items-center justify-between p-4 sm:p-6 overflow-y-auto border-b xl:border-b-0 xl:border-r transition-colors duration-300"
            style={{
              backgroundColor: colors.previewBg,
              borderColor: colors.border
            }}
          >
            {cards.length > 0 ? (
              viewMode === 'focus' ? (
                <div className="flex flex-col items-center justify-center my-auto w-full max-w-[380px] sm:max-w-[400px]">
                  {/* 轮播主体卡片 */}
                  <div className="w-full relative group">
                    {regeneratingCardId === cards[activeCardIndex].id && (
                      <div className="absolute inset-0 z-40 bg-slate-900/60 backdrop-blur-sm rounded-2xl flex flex-col items-center justify-center text-white text-xs gap-2">
                        <RefreshCw className="w-6 h-6 animate-spin text-red-500" />
                        <span>{t("正在局部重新生成此卡片...", "Regenerating this card…")}</span>
                      </div>
                    )}

                    <CardView
                      t={t}
                      key={cards[activeCardIndex].id}
                      card={cards[activeCardIndex]}
                      index={activeCardIndex}
                      total={cards.length}
                      isEditable={true}
                      onUpdateCard={handleUpdateCard}
                      onRegenerateCard={handleRegenerateSingleCard}
                      onDeleteCard={handleDeleteCard}
                      onDuplicateCard={handleDuplicateCard}
                      onMoveCard={handleMoveCard}
                    />

                    {/* 左右翻页按钮 */}
                    {activeCardIndex > 0 && (
                      <button
                        aria-label={t("上一张卡片", "Previous card")}
                        onClick={() => setActiveCardIndex(prev => prev - 1)}
                        className="absolute -left-5 top-1/2 -translate-y-1/2 p-2 rounded-full border shadow-xl transition"
                        style={{
                          backgroundColor: colors.panelBg,
                          borderColor: colors.border,
                          color: colors.text
                        }}
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </button>
                    )}
                    {activeCardIndex < cards.length - 1 && (
                      <button
                        aria-label={t("下一张卡片", "Next card")}
                        onClick={() => setActiveCardIndex(prev => prev + 1)}
                        className="absolute -right-5 top-1/2 -translate-y-1/2 p-2 rounded-full border shadow-xl transition"
                        style={{
                          backgroundColor: colors.panelBg,
                          borderColor: colors.border,
                          color: colors.text
                        }}
                      >
                        <ChevronRight className="w-5 h-5" />
                      </button>
                    )}
                  </div>

                  {/* 底部缩略图导航 & 快速操作 */}
                  <div className="flex flex-wrap items-center justify-center gap-1.5 mt-4 max-w-full">
                    {cards.map((c, idx) => (
                      <button
                        key={c.id}
                        onClick={() => setActiveCardIndex(idx)}
                        className="px-2.5 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1 border shadow-xs"
                        style={{
                          backgroundColor: activeCardIndex === idx ? colors.accent : colors.inputBg,
                          color: activeCardIndex === idx ? '#FFFFFF' : colors.textSecondary,
                          borderColor: activeCardIndex === idx ? colors.accent : colors.border,
                        }}
                      >
                        <span>P{idx + 1}</span>
                        <span className="text-[10px] opacity-80">
                          {c.type === 'cover' ? t('封面', "Cover") : c.type === 'radar' ? t('雷达', "Radar") : c.type === 'ingredient' ? t('成分', "Ingredients") : c.type === 'quote' ? t('金句', "Quote") : c.type === 'comparison' ? t('对决', "Comparison") : c.type === 'detail' ? t('要点', "Details") : c.type === 'verdict' ? t('决策', "Verdict") : t('结语', "Wrap-up")}
                        </span>
                      </button>
                    ))}

                    <button
                      onClick={() => setShowAddCardMenu(!showAddCardMenu)}
                      className="px-2 py-1 rounded-lg text-xs font-bold border border-dashed flex items-center gap-0.5 transition hover:scale-105"
                      style={{
                        backgroundColor: colors.inputBg,
                        borderColor: colors.accent,
                        color: colors.accent
                      }}
                      title={t("插入新卡片", "Insert a new card")}
                    >
                      <Plus className="w-3 h-3" />
                      <span>{t("加页", "Add")}</span>
                    </button>
                  </div>
                </div>
              ) : (
                /* 平铺全览模式 */
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full max-w-4xl pb-8">
                  {cards.map((card, idx) => (
                    <div
                      key={card.id}
                      className="w-full relative rounded-2xl"
                      style={activeCardIndex === idx ? { outline: `2px solid ${colors.accent}`, outlineOffset: 2 } : undefined}
                      onFocusCapture={() => setActiveCardIndex(idx)}
                      onClick={event => {
                        if (!(event.target as Element).closest('button')) setActiveCardIndex(idx);
                      }}
                      onDragOver={event => {
                        if (!draggedCardId.current || draggedCardId.current === card.id) return;
                        event.preventDefault();
                        event.dataTransfer.dropEffect = 'move';
                      }}
                      onDrop={event => {
                        if (!draggedCardId.current) return;
                        event.preventDefault();
                        moveCard(cards.findIndex(item => item.id === draggedCardId.current), idx);
                        draggedCardId.current = null;
                      }}
                    >
                      <CardView
                        t={t}
                        card={card}
                        index={idx}
                        total={cards.length}
                        isEditable={true}
                        onUpdateCard={handleUpdateCard}
                        onRegenerateCard={handleRegenerateSingleCard}
                        onDeleteCard={handleDeleteCard}
                        onDuplicateCard={handleDuplicateCard}
                        onMoveCard={handleMoveCard}
                        onDragCard={(event) => {
                          draggedCardId.current = card.id;
                          event.dataTransfer.effectAllowed = 'move';
                          event.dataTransfer.setData('text/plain', card.id);
                        }}
                        onDragEnd={() => { draggedCardId.current = null; }}
                      />
                    </div>
                  ))}
                </div>
              )
            ) : (
              <div className="flex flex-col items-center justify-center my-auto" style={{ color: colors.textMuted }}>
                <Sparkles className="w-8 h-8 mb-2 animate-pulse" />
                <span className="text-sm">{t("正在加载中...", "Loading…")}</span>
              </div>
            )}
          </div>

          {/* 右侧：爆款文案编辑与复制区 (占 5 列) */}
          <div
            className="xl:col-span-5 p-4 sm:p-6 overflow-y-auto transition-colors duration-300"
            style={{ backgroundColor: colors.appBg }}
          >
            {copy ? (
              <CopywritingSection t={t} copy={copy} onUpdateCopy={setCopy} uiTheme={currentUiTheme} />
            ) : (
              <div className="p-8 text-center text-xs" style={{ color: colors.textMuted }}>{t("文案准备中...", "Preparing post copy…")}</div>
            )}
          </div>
        </div>
      </main>

      {/* 跨平台安装/下载向导弹窗 */}
      {showInstallModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div
            className="w-full max-w-2xl max-h-[90dvh] overflow-y-auto rounded-2xl border shadow-2xl p-6 space-y-4"
            style={{ backgroundColor: colors.panelBg, borderColor: colors.border, color: colors.text }}
          >
            {/* 弹窗头部 */}
            <div className="flex items-center justify-between pb-3 border-b" style={{ borderColor: colors.border }}>
              <div className="flex items-center gap-2">
                <span className="text-xl">🚀</span>
                <div>
                  <h3 className="font-bold text-sm">{t("全平台客户端下载与安装渠道", "Download or install RedCard Studio")}</h3>
                  <p className="text-[11px]" style={{ color: colors.textMuted }}>{t("支持 Windows (.exe) / 苹果 Mac (.app / .dmg) / iPhone & Android", "Available for Windows (.exe), Mac (.app / .dmg), iPhone, and Android")}</p>
                </div>
              </div>
              <button
                aria-label={t("关闭", "Close")}
                onClick={() => setShowInstallModal(false)}
                className="p-1 rounded-lg hover:bg-slate-700/30 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* 平台切换 Tab */}
            <div className="flex items-center gap-2 p-1 rounded-xl border text-xs font-bold" style={{ backgroundColor: colors.inputBg, borderColor: colors.border }}>
              <button
                onClick={() => setDownloadPlatform('win')}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg transition ${downloadPlatform === 'win' ? 'shadow-sm' : 'opacity-70 hover:opacity-100'}`}
                style={{
                  backgroundColor: downloadPlatform === 'win' ? colors.panelBg : 'transparent',
                  color: downloadPlatform === 'win' ? colors.accent : colors.text,
                  border: downloadPlatform === 'win' ? `1px solid ${colors.border}` : 'none'
                }}
              >
                <Monitor className="w-4 h-4" />
                <span>{t("Windows 电脑端", "Windows")}</span>
              </button>

              <button
                onClick={() => setDownloadPlatform('mac')}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg transition ${downloadPlatform === 'mac' ? 'shadow-sm' : 'opacity-70 hover:opacity-100'}`}
                style={{
                  backgroundColor: downloadPlatform === 'mac' ? colors.panelBg : 'transparent',
                  color: downloadPlatform === 'mac' ? colors.accent : colors.text,
                  border: downloadPlatform === 'mac' ? `1px solid ${colors.border}` : 'none'
                }}
              >
                <Apple className="w-4 h-4" />
                <span>{t("Apple 苹果电脑 (Mac)", "Mac")}</span>
              </button>

              <button
                onClick={() => setDownloadPlatform('mobile')}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg transition ${downloadPlatform === 'mobile' ? 'shadow-sm' : 'opacity-70 hover:opacity-100'}`}
                style={{
                  backgroundColor: downloadPlatform === 'mobile' ? colors.panelBg : 'transparent',
                  color: downloadPlatform === 'mobile' ? colors.accent : colors.text,
                  border: downloadPlatform === 'mobile' ? `1px solid ${colors.border}` : 'none'
                }}
              >
                <Smartphone className="w-4 h-4" />
                <span>{t("手机端 (iOS / 安卓)", "Mobile")}</span>
              </button>
            </div>

            {/* Tab 1: Windows 电脑端 */}
            {downloadPlatform === 'win' && (
              <div className="space-y-3 text-xs">
                {/* 渠道 A: 独立免安装绿色版 .exe */}
                <div className="p-4 rounded-xl border space-y-2.5" style={{ backgroundColor: colors.inputBg, borderColor: colors.border }}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 font-bold" style={{ color: colors.accent }}>
                      <span className="text-base">🪟</span>
                      <span className="text-sm">{t("渠道 1：原生轻量 .exe (免安装绿色版)", "Option 1: Portable Windows executable")}</span>
                    </div>
                  </div>
                  <p className="text-[11px] leading-relaxed" style={{ color: colors.textSecondary }}>
                    {t("从项目的 GitHub Actions 下载 RedCard-Studio-Windows.zip。解压后双击 RedCard Studio.exe，保持 dist 文件夹和 EXE 在同一目录。", "Download RedCard-Studio-Windows.zip from GitHub Actions. Extract it, keep the dist folder next to RedCard Studio.exe, and double-click the executable.")}
                  </p>
                </div>

                {/* 渠道 B: 桌面快捷方式一键生成 */}
                <div className="p-4 rounded-xl border space-y-2" style={{ backgroundColor: colors.inputBg, borderColor: colors.border }}>
                  <div className="flex items-center gap-2 font-bold" style={{ color: colors.text }}>
                    <span className="text-base">⚡</span>
                    <span>{t("渠道 2：一键在 Windows 桌面生成红黑图标快捷方式", "Option 2: Create a Windows desktop shortcut")}</span>
                  </div>
                  <p className="text-[11px] leading-relaxed" style={{ color: colors.textSecondary }}>
                    {t("在 Windows 上双击项目中的 ", "On Windows, double-click ")} <strong>scripts/windows/创建桌面快捷方式.bat</strong>{t("，即可为根目录中的 RedCard_Studio.exe 创建桌面快捷方式。", " to create a desktop shortcut for RedCard_Studio.exe in the project root.")}
                  </p>
                </div>

                {/* 渠道 C: PWA 原生应用 */}
                <div className="p-3.5 rounded-xl border flex items-center justify-between" style={{ backgroundColor: colors.inputBg, borderColor: colors.border }}>
                  <div>
                    <div className="font-bold text-xs" style={{ color: colors.text }}>{t("渠道 3：Edge / Chrome PWA 桌面应用", "Option 3: Install with Edge or Chrome")}</div>
                    <div className="text-[11px]" style={{ color: colors.textMuted }}>{t("在当前浏览器地址栏右侧点击“安装应用”图标，即刻常驻开始菜单与任务栏", "Use the install icon in the browser address bar to add the app to your Start menu or taskbar.")}</div>
                  </div>
                  {deferredPrompt && (
                    <button
                      onClick={handleInstallClick}
                      className="px-3 py-1.5 rounded-lg text-xs font-bold border shrink-0 transition"
                      style={{ backgroundColor: colors.accentLight, borderColor: colors.accent, color: colors.accent }}
                    >
                      {t("立即安装", "Install")}
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Tab 2: Apple 苹果电脑 (Mac) */}
            {downloadPlatform === 'mac' && (
              <div className="space-y-3 text-xs">
                {/* 渠道 A: Safari 原生 .app (强烈推荐) */}
                <div className="p-4 rounded-xl border space-y-2.5" style={{ backgroundColor: colors.inputBg, borderColor: colors.border }}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 font-bold" style={{ color: colors.accent }}>
                      <span className="text-base">🍏</span>
                      <span className="text-sm">{t("官方推荐：Safari “添加到程序坞” (生成原生 .app)", "Safari: Add to Dock")}</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full font-semibold border" style={{ backgroundColor: colors.accentLight, color: colors.accent, borderColor: colors.borderSubtle }}>{t("macOS 官方能力", "Built into macOS")}</span>
                    </div>
                  </div>
                  <div className="text-[11px] leading-relaxed space-y-1.5" style={{ color: colors.textSecondary }}>
                    <div className="flex items-start gap-1.5">
                      <span className="font-bold shrink-0" style={{ color: colors.text }}>{t("步骤 1:", "Step 1:")}</span>
                      <span>{t("在 Mac 电脑的 ", "Open this page in ")} <strong>{t("Safari 浏览器", "Safari")}</strong> {t("中打开当前网址。", " on your Mac.")}</span>
                    </div>
                    <div className="flex items-start gap-1.5">
                      <span className="font-bold shrink-0" style={{ color: colors.text }}>{t("步骤 2:", "Step 2:")}</span>
                      <span>{t("点击 Mac 顶部菜单栏 ", "In the menu bar, choose ")} <strong>{t("【文件 (File)】 ➔ 【添加到程序坞 (Add to Dock)】", "File → Add to Dock")}</strong>{t("。", ".")}</span>
                    </div>
                    <div className="flex items-start gap-1.5">
                      <span className="font-bold shrink-0" style={{ color: colors.text }}>{t("步骤 3:", "Step 3:")}</span>
                      <span>{t("在 Mac 的“应用程序”或 Launchpad 中找到 RedCard Studio.app。", "Find RedCard Studio.app in Applications or Launchpad.")}</span>
                    </div>
                  </div>
                  <div
                    className="p-2.5 rounded-lg border text-[11px] flex items-center gap-2 font-medium"
                    style={{
                      backgroundColor: currentUiTheme.type === 'dark' ? 'rgba(16, 185, 129, 0.12)' : 'rgba(16, 185, 129, 0.08)',
                      borderColor: currentUiTheme.type === 'dark' ? 'rgba(16, 185, 129, 0.3)' : 'rgba(16, 185, 129, 0.4)',
                      color: currentUiTheme.type === 'dark' ? '#34D399' : '#047857'
                    }}
                  >
                    <Check className="w-4 h-4 shrink-0 text-emerald-500" />
                    <span>{t("核心优势：完全免受 Apple Gatekeeper 拦截警告，享受 Mac 原生触控手势与离线秒开体验！", "The app opens in its own window and can use cached files offline.")}</span>
                  </div>
                </div>

                {/* 渠道 B: GitHub Actions DMG 独立安装包 */}
                <div className="p-4 rounded-xl border space-y-2" style={{ backgroundColor: colors.inputBg, borderColor: colors.border }}>
                  <div className="flex items-center gap-2 font-bold" style={{ color: colors.text }}>
                    <span className="text-base">📦</span>
                    <span>{t("渠道 2：GitHub Actions 云端自动构建 DMG 安装包", "Option 2: Build a DMG with GitHub Actions")}</span>
                  </div>
                  <p className="text-[11px] leading-relaxed" style={{ color: colors.textSecondary }}>
                    {t("项目已预置 ", "The workflow ")} <code>.github/workflows/desktop-release.yml</code>{t("。推送代码到 GitHub 仓库后，GitHub 提供的苹果 macOS 服务器将全自动编译出 ", " runs on GitHub’s macOS runners after a push and produces ")} <strong>RedCard-Studio-mac.dmg</strong>{t("。", ".")}
                  </p>
                  <p className="text-[10px]" style={{ color: colors.textMuted }}>
                    {t("💡 提示：双击未签名的 DMG 时若提示“无法验证开发者”，在【访达】➔【应用程序】中 ", "If macOS flags an unverified developer, open Finder → Applications, ")}<strong>{t("按住 Control 键点击图标并选择【打开】", "Control-click the app and choose Open")}</strong>{t("即可正常启动。", " to launch it.")}
                  </p>
                </div>
              </div>
            )}

            {/* Tab 3: 手机端 (iPhone & Android) */}
            {downloadPlatform === 'mobile' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {/* iPhone / iPad */}
                <div className="p-3.5 rounded-xl border space-y-2" style={{ backgroundColor: colors.inputBg, borderColor: colors.border }}>
                  <div className="flex items-center gap-2 font-bold" style={{ color: colors.accent }}>
                    <span>🍎</span>
                    <span>iPhone / iPad (iOS)</span>
                  </div>
                  <p className="text-[11px] leading-relaxed" style={{ color: colors.textSecondary }}>
                    {t("在 Safari 浏览器中打开本项目，点击底部的 ", "Open the app in Safari, tap ")} <strong>{t("【分享】", "Share")}</strong> {t("按钮，下拉选择 ", ", then select ")} <strong>{t("【添加到主屏幕】", "Add to Home Screen")}</strong>{t("，即刻化身全屏独立 iOS App，支持离线缓存！", " to use it in a standalone window with offline caching.")}
                  </p>
                </div>

                {/* Android */}
                <div className="p-3.5 rounded-xl border space-y-2.5" style={{ backgroundColor: colors.inputBg, borderColor: colors.border }}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 font-bold" style={{ color: colors.accent }}>
                      <span>🤖</span>
                      <span>{t("Android (安卓手机)", "Android")}</span>
                    </div>
                    <span className="text-[10px] px-1.5 py-0.5 rounded-full font-semibold border" style={{ backgroundColor: colors.accentLight, color: colors.accent, borderColor: colors.borderSubtle }}>{t("WebAPK / 原生工程", "WebAPK / Native project")}</span>
                  </div>
                  <div className="text-[11px] leading-relaxed space-y-1.5" style={{ color: colors.textSecondary }}>
                    <p>
                      <strong>{t("方式 1（推荐 · 免未知来源告警）： ", "Option 1: ")}</strong>{t("用手机 Chrome/Edge 或自带浏览器打开，点击右上角 ", "Open the app in Chrome or Edge and choose ")} <strong>{t("【...】 ➔ 【安装应用】", "Menu → Install app")}</strong>{t("，安卓底层会自动生成 WebAPK 原生独立应用。", " to add the app to your device.")}
                    </p>
                    <p>
                      <strong>{t("方式 2（离线 APK 安装包）： ", "Option 2: ")}</strong>{t("项目内已生成标准安卓工程 ", "Open ")} <code>android/</code>{t("，推送到 GitHub 可通过云端流水线自动下载 ", " in Android Studio or download the ")} <code>.apk</code>{t("，或用 Android Studio 直接导出。", " artifact after a successful GitHub Actions build.")}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* 弹窗底部操作 */}
            <div className="pt-2 flex items-center justify-between border-t" style={{ borderColor: colors.border }}>
              <span className="text-[11px]" style={{ color: colors.textMuted }}>
                {t("当前工作区已同步就绪", "Workspace ready")}
              </span>
              <button
                onClick={() => setShowInstallModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold transition"
                style={{ background: colors.btnPrimary, color: colors.btnPrimaryText }}
              >
                {t("完成", "Done")}
              </button>
            </div>
          </div>
        </div>
      )}
      {exportCards.length > 0 && (
        <div aria-hidden="true" className="fixed top-0 left-[-10000px] w-[384px] pointer-events-none">
          {exportCards.map(card => (
            <CardView t={t} key={card.id} card={card} index={card.pageNum - 1} total={card.totalPages} exportMode />
          ))}
        </div>
      )}
    </div>
  );
}
