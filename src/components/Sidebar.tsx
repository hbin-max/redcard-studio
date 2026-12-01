import type { Language, LocalizedText, Translate } from '../i18n';
import React, { useRef, useState } from 'react';
import type { GenerationConfig, ReferenceImage } from '../types';
import type { UiTheme } from '../uiThemes';
import { THEMES } from '../themes';
import { removeImageBackgroundClient } from '../utils/imageMatting';
import { 
  Sparkles, 
  Upload, 
  Image as ImageIcon, 
  X, 
  Settings2, 
  Palette, 
  Check, 
  Layers, 
  FileText,
  UserCheck,
  Wand2
} from 'lucide-react';

interface SidebarProps {
  t: Translate;
  language: Language;
  onChangeLanguage: (language: Language) => void;
  config: GenerationConfig;
  onChangeConfig: (newConfig: GenerationConfig) => void;
  referenceImages: ReferenceImage[];
  onAddImage: (image: ReferenceImage) => void;
  onRemoveImage: (id: string) => void;
  onUpdateImage: (image: ReferenceImage) => void;
  onGenerate: () => void;
  isGenerating: boolean;
  uiTheme: UiTheme;
}

export const Sidebar: React.FC<SidebarProps> = ({
  t,
  language,
  onChangeLanguage,
  config,
  onChangeConfig,
  referenceImages,
  onAddImage,
  onRemoveImage,
  onUpdateImage,
  onGenerate,
  isGenerating,
  uiTheme,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showApiSettings, setShowApiSettings] = useState(false);
  const [isMatting, setIsMatting] = useState(false);
  const [imageError, setImageError] = useState<LocalizedText | null>(null);

  const colors = uiTheme.colors;

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    setImageError(null);

    for (const file of files) {
      const url = URL.createObjectURL(file);
      try {
        const image = new Image();
        image.src = url;
        await image.decode();
        const scale = Math.min(1, 1200 / Math.max(image.naturalWidth, image.naturalHeight));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
        const context = canvas.getContext('2d');
        if (!context) throw new Error('无法读取图片画布');
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        onAddImage({
          id: url,
          name: file.name,
          dataUrl: canvas.toDataURL(file.type === 'image/jpeg' ? 'image/jpeg' : 'image/png', 0.88),
          role: 'product',
        });
      } catch {
        setImageError([`无法读取图片「${file.name}」，请换用 PNG 或 JPEG 图片。`, `Could not read “${file.name}”. Try a PNG or JPEG image.`]);
      } finally {
        URL.revokeObjectURL(url);
      }
    }
  };
  // 触发客户端智能去背景 / AI 抠图
  const handleToggleMatting = async () => {
    const selectedImg = referenceImages.find(img => img.id === config.selectedImageId);
    if (!selectedImg) return;
    setImageError(null);

    if (selectedImg.isMatted) {
      // 还原原图
      onUpdateImage({
        ...selectedImg,
        isMatted: false
      });
      return;
    }

    setIsMatting(true);
    try {
      const mattedUrl = await removeImageBackgroundClient(selectedImg.dataUrl);
      onUpdateImage({
        ...selectedImg,
        isMatted: true,
        mattedDataUrl: mattedUrl
      });
    } catch (err) {
      console.error('抠图处理失败:', err);
      setImageError(['去背景失败，请尝试更换图片。', 'Could not remove the background. Try a different image.']);
    } finally {
      setIsMatting(false);
    }
  };

  const selectedImage = referenceImages.find(img => img.id === config.selectedImageId);

  const categories = [
    { id: 'tech', label: t('📱 数码产品深度测评', "📱 Tech reviews"), desc: t('参数PK、红黑榜、雷达图', "Specs, pros and cons, and radar charts") },
    { id: 'skincare', label: t('💄 美妆成分护肤科普', "💄 Skincare ingredients"), desc: t('成分信号灯、肤质避坑、雷达图', "Ingredient safety, skin types, and radar charts") },
    { id: 'knowledge', label: t('💡 读书笔记/思维模型', "💡 Books and mental models"), desc: t('经典金句、底层逻辑导图', "Key quotes and concept maps") },
    { id: 'review', label: t('⚖️ 方案/好物对比横评', "⚖️ Comparisons"), desc: t('优缺点权衡、买前必看', "Trade-offs and buying advice") },
    { id: 'tutorial', label: t('📖 保姆级教程/步骤拆解', "📖 Step-by-step tutorials"), desc: t('Step 1-2-3 流程指南', "A guided workflow") },
  ];

  return (
    <aside
      className="w-full lg:w-96 lg:shrink-0 p-5 flex flex-col justify-between lg:overflow-y-auto space-y-5 lg:h-full transition-colors duration-300"
      style={{
        backgroundColor: colors.sidebarBg,
        borderColor: colors.border,
        borderRightWidth: '1px',
        borderRightStyle: 'solid',
        color: colors.text,
      }}
    >
      <div className="space-y-5">
        {/* 产品 Header */}
        <div
          className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b transition-colors"
          style={{ borderColor: colors.border }}
        >
          <div className="flex items-center gap-2.5">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center text-white font-black text-lg shadow-md"
              style={{ background: colors.btnPrimary }}
            >
              📕
            </div>
            <div>
              <h1 className="font-bold text-sm flex items-center gap-1.5" style={{ color: colors.text }}>
                RedCard Studio
                <span
                  className="text-[10px] px-1.5 py-0.5 rounded-full font-bold"
                  style={{ backgroundColor: colors.accentLight, color: colors.accent }}
                >
                  v2.0
                </span>
              </h1>
              <p className="text-[11px]" style={{ color: colors.textMuted }}>{t("小红书干货/测评图文生成器", "Xiaohongshu Carousel Studio")}</p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <select
              aria-label={t("界面语言", "Interface language")}
              value={language}
              onChange={event => onChangeLanguage(event.target.value === "en" ? "en" : "zh-CN")}
              className="max-w-full rounded-lg border px-2 py-1.5 text-xs font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
              style={{ backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.text, outlineColor: colors.accent }}
            >
              <option value="zh-CN" lang="zh-CN">简体中文</option>
              <option value="en" lang="en">English</option>
            </select>
            <button
              onClick={() => setShowApiSettings(!showApiSettings)}
              className="p-2 rounded-xl border transition"
              style={{
                backgroundColor: showApiSettings ? colors.accentLight : colors.inputBg,
                borderColor: showApiSettings ? colors.accent : colors.border,
                color: showApiSettings ? colors.accent : colors.textSecondary,
              }}
              title={t("API 设置 (可选在线大模型)", "API settings (optional)")}
            >
              <Settings2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* API 展开设置面板 */}
        {showApiSettings && (
          <div
            className="p-4 rounded-xl border space-y-3 text-xs"
            style={{ backgroundColor: colors.inputBg, borderColor: colors.border }}
          >
            <div className="flex items-center justify-between">
              <span className="font-bold" style={{ color: colors.text }}>{t("在线大模型设置 (可选)", "Model settings (optional)")}</span>
              <span className="text-[10px]" style={{ color: colors.textMuted }}>{t("留空则使用智能离线引擎", "Leave blank to use offline templates")}</span>
            </div>
            <div>
              <label className="text-[11px] block mb-1" style={{ color: colors.textSecondary }}>{t("API 地址", "API base URL")}</label>
              <input
                type="text"
                placeholder="https://api.openai.com/v1"
                value={config.apiBaseUrl || ''}
                onChange={(e) => onChangeConfig({ ...config, apiBaseUrl: e.target.value })}
                className="w-full rounded-lg p-2 text-xs focus:outline-none"
                style={{
                  backgroundColor: colors.sidebarBg,
                  borderColor: colors.border,
                  borderWidth: '1px',
                  color: colors.text
                }}
              />
            </div>
            <div>
              <label className="text-[11px] block mb-1" style={{ color: colors.textSecondary }}>{t("API 密钥", "API key")}</label>
              <input
                type="password"
                autoComplete="off"
                placeholder="sk-..."
                value={config.apiKey || ''}
                onChange={(e) => onChangeConfig({ ...config, apiKey: e.target.value })}
                className="w-full rounded-lg p-2 text-xs focus:outline-none"
                style={{
                  backgroundColor: colors.sidebarBg,
                  borderColor: colors.border,
                  borderWidth: '1px',
                  color: colors.text
                }}
              />
            </div>
            <div>
              <label className="text-[11px] block mb-1" style={{ color: colors.textSecondary }}>{t("模型名称", "Model name")}</label>
              <input
                type="text"
                placeholder={t("留空使用默认模型，如 deepseek-flash", "Leave blank for the default model, such as deepseek-flash")}
                value={config.modelName ?? ''}
                onChange={(e) => onChangeConfig({ ...config, modelName: e.target.value })}
                className="w-full rounded-lg p-2 text-xs focus:outline-none"
                style={{
                  backgroundColor: colors.sidebarBg,
                  borderColor: colors.border,
                  borderWidth: '1px',
                  color: colors.text
                }}
              />
            </div>
            <p className="text-[10px]" style={{ color: colors.textSecondary }}>{t("在线生成会将输入文本和选中的参考图发送到此 API。", "Online generation sends your text and selected reference image to this API.")}</p>
          </div>
        )}

        {/* 1. 上传参考图片与端侧智能抠图 */}
        <div>
          <label className="text-xs font-bold mb-2 flex items-center justify-between" style={{ color: colors.text }}>
            <span className="flex items-center gap-1.5">
              <ImageIcon className="w-3.5 h-3.5" style={{ color: colors.accent }} />
              {t(`参考图片物料 (${referenceImages.length})`, `Reference images (${referenceImages.length})`)}
            </span>
            <span className="text-[10px]" style={{ color: colors.textMuted }}>{t("支持实拍/截图", "Photos or screenshots")}</span>
          </label>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={handleFileChange}
          />
          {imageError && <p role="status" className="mb-2 text-xs" style={{ color: colors.textSecondary }}>{t(...imageError)}</p>}

          {referenceImages.length === 0 ? (
            <div
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed rounded-xl p-4 flex flex-col items-center justify-center text-center cursor-pointer transition group"
              style={{
                borderColor: colors.border,
                backgroundColor: colors.inputBg,
              }}
            >
              <Upload className="w-6 h-6 mb-1.5 transition" style={{ color: colors.accent }} />
              <span className="text-xs font-semibold" style={{ color: colors.text }}>{t("点击上传参考图片", "Upload reference images")}</span>
              <span className="text-[10px] mt-0.5" style={{ color: colors.textMuted }}>{t("实物图将自动嵌入卡片封面", "The selected image appears on the cover")}</span>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="grid grid-cols-3 gap-2">
                {referenceImages.map((img) => {
                  const isSelected = config.selectedImageId === img.id;
                  const displaySrc = img.isMatted && img.mattedDataUrl ? img.mattedDataUrl : img.dataUrl;
                  return (
                    <div
                      key={img.id}
                      onClick={() => onChangeConfig({ ...config, selectedImageId: img.id })}
                      className="relative aspect-square rounded-xl overflow-hidden border-2 cursor-pointer transition"
                      style={{
                        borderColor: isSelected ? colors.accent : colors.border,
                        backgroundColor: img.isMatted ? colors.accentLight : 'transparent'
                      }}
                    >
                      <img src={displaySrc} alt={img.name} className="w-full h-full object-contain p-1" />
                      {isSelected && (
                        <div
                          className="absolute top-1 left-1 text-white rounded-full p-0.5"
                          style={{ backgroundColor: colors.accent }}
                        >
                          <Check className="w-3 h-3" />
                        </div>
                      )}
                      {img.isMatted && (
                        <div className="absolute bottom-1 left-1 text-[9px] bg-emerald-600/90 text-white font-bold px-1 rounded shadow">
                          {t("已去背景", "Background removed")}
                        </div>
                      )}
                      <button
                        aria-label={t(`删除参考图片 ${img.name}`, `Remove reference image ${img.name}`)}
                        onClick={(e) => {
                          e.stopPropagation();
                          onRemoveImage(img.id);
                        }}
                        className="absolute top-1 right-1 bg-black/70 hover:bg-red-600 text-white rounded-full p-0.5 transition"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="aspect-square rounded-xl border border-dashed flex flex-col items-center justify-center cursor-pointer transition"
                  style={{
                    borderColor: colors.border,
                    backgroundColor: colors.inputBg,
                    color: colors.textSecondary
                  }}
                >
                  <Upload className="w-4 h-4 mb-1" />
                  <span className="text-[10px]">{t("添加更多", "Add more")}</span>
                </div>
              </div>

              {/* 智能抠图 / 去背景操作条 */}
              {selectedImage && (
                <div className="pt-1">
                  <button
                    onClick={handleToggleMatting}
                    disabled={isMatting}
                    className="w-full py-1.5 px-3 rounded-lg text-xs font-semibold border flex items-center justify-center gap-1.5 transition active:scale-98 shadow-sm"
                    style={{
                      backgroundColor: selectedImage.isMatted ? '#ECFDF5' : colors.inputBg,
                      borderColor: selectedImage.isMatted ? '#10B981' : colors.border,
                      color: selectedImage.isMatted ? '#047857' : colors.accent,
                    }}
                  >
                    {isMatting ? (
                      <>
                        <div className="w-3.5 h-3.5 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
                        <span>{t("AI 端侧抠图中...", "Removing background on this device…")}</span>
                      </>
                    ) : selectedImage.isMatted ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span>{t("已开启智能抠图 (点击还原)", "Background removed (click to restore)")}</span>
                      </>
                    ) : (
                      <>
                        <Wand2 className="w-3.5 h-3.5" />
                        <span>{t("✨ AI 智能抠图 / 提取透明底主体", "✨ Remove image background")}</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* 2. 主题与需求输入 */}
        <div className="space-y-3">
          <div>
            <label className="text-xs font-bold mb-1.5 flex items-center gap-1.5" style={{ color: colors.text }}>
              <FileText className="w-3.5 h-3.5" style={{ color: colors.accent }} />
              {t("测评/干货主题", "Review or guide topic")}
            </label>
            <input
              type="text"
              value={config.topic}
              onChange={(e) => onChangeConfig({ ...config, topic: e.target.value })}
              placeholder={t("例如：iPhone 16 与 15 深度横评对比", "Example: iPhone 16 vs. iPhone 15")}
              className="w-full rounded-xl p-2.5 text-xs focus:outline-none"
              style={{
                backgroundColor: colors.inputBg,
                borderColor: colors.border,
                borderWidth: '1px',
                color: colors.text
              }}
            />
          </div>

          <div>
            <label className="text-xs font-bold mb-1.5 block" style={{ color: colors.text }}>
              {t("简短核心需求与补充说明", "Brief and additional details")}
            </label>
            <textarea
              value={config.details}
              onChange={(e) => onChangeConfig({ ...config, details: e.target.value })}
              rows={3}
              placeholder={t("例如：侧重日常续航和发热，预算5000-7000，希望给出明确避坑建议和红黑榜", "Example: Compare battery life and heat, with a budget of ¥5,000–7,000.")}
              className="w-full rounded-xl p-2.5 text-xs focus:outline-none resize-none leading-relaxed"
              style={{
                backgroundColor: colors.inputBg,
                borderColor: colors.border,
                borderWidth: '1px',
                color: colors.text
              }}
            />
          </div>
        </div>

        {/* 3. 卡片分类选择器 */}
        <div>
          <label className="text-xs font-bold mb-2 flex items-center gap-1.5" style={{ color: colors.text }}>
            <Layers className="w-3.5 h-3.5" style={{ color: colors.accent }} />
            {t("卡片场景分类 (5 大热门垂类)", "Content category")}
          </label>
          <div className="grid grid-cols-2 gap-2">
            {categories.map((cat) => {
              const active = config.category === cat.id;
              return (
                <div
                  key={cat.id}
                  onClick={() => onChangeConfig({ ...config, category: cat.id as any })}
                  className="p-2.5 rounded-xl border text-xs cursor-pointer transition"
                  style={{
                    backgroundColor: active ? colors.accentLight : colors.inputBg,
                    borderColor: active ? colors.accent : colors.border,
                    color: active ? colors.accent : colors.textSecondary
                  }}
                >
                  <div className="font-semibold" style={{ color: active ? colors.accent : colors.text }}>
                    {cat.label}
                  </div>
                  <div className="text-[10px] mt-0.5 truncate" style={{ color: colors.textMuted }}>
                    {cat.desc}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 4. 卡片模板主题配色选择 */}
        <div>
          <label className="text-xs font-bold mb-2 flex items-center gap-1.5" style={{ color: colors.text }}>
            <Palette className="w-3.5 h-3.5" style={{ color: colors.accent }} />
            {t("卡片内置风格 (3:4卡片皮肤)", "Card theme (3:4)")}
          </label>
          <div className="grid grid-cols-3 gap-2">
            {Object.values(THEMES).map((th) => {
              const isSelected = config.theme === th.id;
              return (
                <div
                  key={th.id}
                  onClick={() => onChangeConfig({ ...config, theme: th.id })}
                  className="p-2 rounded-xl border cursor-pointer transition flex items-center gap-2"
                  style={{
                    backgroundColor: isSelected ? colors.accentLight : colors.inputBg,
                    borderColor: isSelected ? colors.accent : colors.border,
                    color: isSelected ? colors.text : colors.textSecondary
                  }}
                >
                  <span
                    className="w-3.5 h-3.5 rounded-full shrink-0 shadow-inner"
                    style={{ backgroundColor: th.previewColor }}
                  />
                  <span className="text-[11px] truncate font-medium">{t(th.name, th.nameEnglish)}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* 5. 底部作者水印设置 */}
        <div>
          <label className="text-xs font-bold mb-1.5 flex items-center gap-1.5" style={{ color: colors.text }}>
            <UserCheck className="w-3.5 h-3.5" style={{ color: colors.accent }} />
            {t("作者水印署名", "Author watermark")}
          </label>
          <input
            type="text"
            value={config.authorName}
            onChange={(e) => onChangeConfig({ ...config, authorName: e.target.value })}
            placeholder={t("例如：测评研究所", "Example: Review Lab")}
            className="w-full rounded-xl p-2.5 text-xs focus:outline-none"
            style={{
              backgroundColor: colors.inputBg,
              borderColor: colors.border,
              borderWidth: '1px',
              color: colors.text
            }}
          />
        </div>
      </div>

      {/* 底部一键生成按钮 */}
      <div className="pt-4 border-t" style={{ borderColor: colors.border }}>
        <button
          onClick={onGenerate}
          disabled={isGenerating || !config.topic.trim()}
          className="w-full py-3 px-4 rounded-xl font-bold text-sm shadow-lg transition flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed active:scale-98"
          style={{
            background: colors.btnPrimary,
            color: colors.btnPrimaryText,
          }}
        >
          {isGenerating ? (
            <>
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              <span>{t("智能编排中...", "Generating…")}</span>
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              <span>{t("⚡ 一键生成小红书图文", "⚡ Generate carousel")}</span>
            </>
          )}
        </button>
      </div>
    </aside>
  );
};
