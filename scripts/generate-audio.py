"""Build-time static audio generator for AmiStudy (100% pure-static cloud assets).

Generates:
  1. public/audio/clips/*.mp3   - Full-phrase reversed Mandarin clips for all 20 Soundboard pads,
                                  12 Blind Box memes, Quiz prompts, and proper nouns
                                  (Aminoac uses Chinese phonology with c = ts [tsʰ], NOT k / sh).
  2. src/data/audioManifest.ts  - Lookup map from Chinese/Aminoac phrase to static MP3 path.
  3. public/audio/pinyin-atlas.mp3 + src/data/pinyinAtlas.ts
                                - All ~408 Mandarin pinyin syllables synthesized with Chinese neural TTS
                                  and waveform-reversed, packed into one compact static sprite so ANY
                                  arbitrary user-typed Chinese text plays authentic reversed Mandarin
                                  entirely in the browser with Web Audio API (zero backend!).

Run once locally when adding phrases:
  C:\\Users\\cheru\\anaconda3\\envs\\aminoac_env\\python.exe scripts/generate-audio.py
"""

import asyncio
import json
import os
import re
import subprocess
import tempfile
import wave
from pathlib import Path

import edge_tts
from pypinyin import Style, pinyin
from pypinyin.pinyin_dict import pinyin_dict

ROOT = Path(__file__).resolve().parent.parent
CLIPS_DIR = ROOT / "public" / "audio" / "clips"
ATLAS_MP3 = ROOT / "public" / "audio" / "pinyin-atlas.mp3"
MANIFEST_TS = ROOT / "src" / "data" / "audioManifest.ts"
ATLAS_TS = ROOT / "src" / "data" / "pinyinAtlas.ts"

VOICE = "zh-CN-XiaoxiaoNeural"
SAMPLE_RATE = 24000
CONCURRENCY = 6


# ---------------------------------------------------------------------------
# Helpers: synthesize, trim gently (-60dB preserves unvoiced c/s/sh/q/x/t/p/k),
# reverse, concatenate segments with smooth 18ms crossfade.
# ---------------------------------------------------------------------------

async def tts_to_wav(text: str, out_wav: Path, *, reverse: bool, rate: str = "+0%", sem: asyncio.Semaphore):
    raw_mp3 = out_wav.with_suffix(".raw.mp3")
    last_err = None
    for attempt in range(4):
        try:
            async with sem:
                comm = edge_tts.Communicate(text, voice=VOICE, rate=rate)
                await comm.save(str(raw_mp3))
            if raw_mp3.exists() and raw_mp3.stat().st_size > 200:
                break
        except Exception as exc:
            last_err = exc
            await asyncio.sleep(0.8 * (attempt + 1))
    else:
        raise RuntimeError(f"edge-tts failed for {text!r}: {last_err}")

    # Trim leading & trailing silence gently (-60dB so unvoiced Chinese consonants never get clipped)
    af = (
        "silenceremove=start_periods=1:start_silence=0.01:start_threshold=-60dB,"
        "areverse,"
        "silenceremove=start_periods=1:start_silence=0.01:start_threshold=-60dB"
    )
    if not reverse:
        af += ",areverse"

    subprocess.run(
        [
            "ffmpeg", "-y", "-v", "error",
            "-i", str(raw_mp3),
            "-af", af,
            "-ac", "1", "-ar", str(SAMPLE_RATE), "-sample_fmt", "s16",
            str(out_wav),
        ],
        check=True,
    )
    raw_mp3.unlink(missing_ok=True)


def wav_to_mp3(in_wav: Path, out_mp3: Path, bitrate: str = "48k"):
    out_mp3.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        [
            "ffmpeg", "-y", "-v", "error",
            "-i", str(in_wav),
            "-ac", "1", "-ar", str(SAMPLE_RATE), "-b:a", bitrate,
            str(out_mp3),
        ],
        check=True,
    )


def concat_wavs_crossfade(wav_paths: list[Path], out_wav: Path, fade_sec: float = 0.02):
    if len(wav_paths) == 1:
        out_wav.write_bytes(wav_paths[0].read_bytes())
        return
    inputs: list[str] = []
    for p in wav_paths:
        inputs += ["-i", str(p)]
    filters: list[str] = []
    prev = "[0]"
    for i in range(1, len(wav_paths)):
        nxt = f"[a{i}]" if i < len(wav_paths) - 1 else "[out]"
        filters.append(f"{prev}[{i}]acrossfade=d={fade_sec}:c1=tri:c2=tri{nxt}")
        prev = nxt
    subprocess.run(
        [
            "ffmpeg", "-y", "-v", "error",
            *inputs,
            "-filter_complex", ";".join(filters),
            "-map", "[out]",
            "-ac", "1", "-ar", str(SAMPLE_RATE), "-sample_fmt", "s16",
            str(out_wav),
        ],
        check=True,
    )


# ---------------------------------------------------------------------------
# Part 1: Full-phrase static clips for Soundboard, Blind Box, Quiz, Proper Nouns
# Each clip is defined as a list of segments played in final Aminoac order:
#   (chinese_text, reverse_bool, rate_str)
# ---------------------------------------------------------------------------

CLIP_SPECS: list[dict] = [
    # --- Core proper nouns (reused in both standalone clips & arbitrary-text composition) ---
    {
        "id": "prop_aminoac",
        "keys": ["阿米诺斯", "Aminoac", "aminoac"],
        # Reversed Mandarin "曹尼玛" (cáo ní mǎ) -> crisp [a.mi.no.a.tsʰ] (Chinese c = ts!)
        "segments": [("曹尼玛", True, "-5%")],
    },
    {
        "id": "prop_aminoacish",
        "keys": ["阿米诺斯语", "Aminoacish", "aminoacish"],
        "segments": [("曹尼玛", True, "-5%"), ("希", False, "+20%")],
    },
    {
        "id": "prop_bukinh",
        "keys": ["布津市", "布津", "Bukinh", "bukinh"],
        "segments": [("布津", False, "+0%")],
    },
    {
        "id": "prop_hakimi",
        "keys": ["哈基米", "Hakimi", "hakimi"],
        "segments": [("哈基米", False, "+5%")],
    },
    {
        "id": "prop_nobbang",
        "keys": ["诺镑", "Nob Bang", "nob bang"],
        "segments": [("诺镑", False, "+0%")],
    },
    {
        "id": "prop_haimgim",
        "keys": ["海境", "海境市", "Haimgim", "haimgim"],
        "segments": [("海姆金", False, "+10%")],
    },
    {
        "id": "prop_ginjuh",
        "keys": ["静湖", "GinjUh", "ginjuh"],
        "segments": [("金朱", False, "+5%")],
    },
    {
        "id": "prop_ibash",
        "keys": ["伊巴什", "Ibash", "ibash"],
        "segments": [("伊巴什", False, "+5%")],
    },

    # --- 16 ordinary Soundboard pads (100% authentic reversed Mandarin) ---
    {"id": "pad_hello", "keys": ["你好", "Oahin"], "segments": [("你好", True, "+0%")]},
    {"id": "pad_thanks", "keys": ["谢谢", "Xeixei"], "segments": [("谢谢", True, "+0%")]},
    {"id": "pad_bye", "keys": ["再见", "Naijiaz"], "segments": [("再见", True, "+0%")]},
    {"id": "pad_morning", "keys": ["早安", "Naoaz"], "segments": [("早安", True, "+0%")]},
    {"id": "pad_night", "keys": ["晚安", "Nanaw"], "segments": [("晚安", True, "+0%")]},
    {"id": "pad_help", "keys": ["救命啊", "A gnimuij"], "segments": [("救命啊", True, "+5%")]},
    {"id": "pad_nowork", "keys": ["不想上班", "Nabgnahs gnaixub"], "segments": [("不想上班", True, "+5%")]},
    {"id": "pad_slacking", "keys": ["摸鱼中", "Gnohz uyom"], "segments": [("摸鱼中", True, "+0%")]},
    {"id": "pad_offwork", "keys": ["下班了", "El nabaix"], "segments": [("下班了", True, "+5%")]},
    {"id": "pad_hungry", "keys": ["我好饿", "E oah ow"], "segments": [("我好饿", True, "+5%")]},
    {"id": "pad_lowbat", "keys": ["电量不足", "Uzub gnailnaid"], "segments": [("电量不足", True, "+5%")]},
    {"id": "pad_haha", "keys": ["笑死我了", "El ow is oaix"], "segments": [("笑死我了", True, "+5%")]},
    {"id": "pad_awesome", "keys": ["太棒了", "Elgnabiat"], "segments": [("太棒了", True, "+5%")]},
    {"id": "pad_ok", "keys": ["没问题", "Itnew iem"], "segments": [("没问题", True, "+5%")]},
    {"id": "pad_love", "keys": ["我喜欢你", "In nauhix ow"], "segments": [("我喜欢你", True, "+5%")]},
    {"id": "pad_rich", "keys": ["我要发财", "Iacaf oayow"], "segments": [("我要发财", True, "+5%")]},

    # --- 12 Blind Box memes (matching exact written Aminoac token order!) ---
    {
        "id": "meme_01_nowork",
        "keys": ["这班是一天也上不下去了。", "这班是一天也上不下去了"],
        "segments": [("这班是一天也上不下去了。", True, "+8%")],
    },
    {
        "id": "meme_02_brain",
        "keys": ["别问，问就是大脑已经关机。", "别问，问就是大脑已经关机"],
        "segments": [("别问，问就是大脑已经关机。", True, "+8%")],
    },
    {
        "id": "meme_03_supper",
        "keys": ["今晚谁请客吃夜宵？", "今晚谁请客吃夜宵"],
        "segments": [("今晚谁请客吃夜宵？", True, "+8%")],
    },
    {
        "id": "meme_04_sleep",
        "keys": ["我发誓今晚十二点前一定睡觉！", "我发誓今晚十二点前一定睡觉"],
        "segments": [("我发誓今晚十二点前一定睡觉！", True, "+8%")],
    },
    {
        "id": "meme_05_hakimi",
        "keys": ["哈基米实在太可爱啦！", "哈基米实在太可爱啦"],
        # Written order: Al iaek iat iazihs Hakimi！
        "segments": [("实在太可爱啦", True, "+8%"), ("哈基米", False, "+5%")],
    },
    {
        "id": "meme_06_nobbang",
        "keys": ["钱包又空了，借我十诺镑！", "钱包又空了，借我十诺镑"],
        # Written order: Nob Bang ihs ow eij， el gnok uoy oabnaiq！
        "segments": [("诺镑", False, "+5%"), ("钱包又空了，借我十", True, "+8%")],
    },
    {
        "id": "meme_07_fish",
        "keys": ["你是不是在偷偷摸鱼？", "你是不是在偷偷摸鱼"],
        "segments": [("你是不是在偷偷摸鱼？", True, "+8%")],
    },
    {
        "id": "meme_08_boss",
        "keys": ["老板来了，快切屏幕！", "老板来了，快切屏幕"],
        "segments": [("老板来了，快切屏幕！", True, "+8%")],
    },
    {
        "id": "meme_09_fullscore",
        "keys": ["这波操作我给满分！", "这波操作我给满分"],
        "segments": [("这波操作我给满分！", True, "+8%")],
    },
    {
        "id": "meme_10_lowbat",
        "keys": ["明天再说吧，今天电量不足。", "明天再说吧，今天电量不足"],
        "segments": [("明天再说吧，今天电量不足。", True, "+8%")],
    },
    {
        "id": "meme_11_hello_world",
        "keys": ["你好世界！", "你好世界", "Eijihs Oahin", "Eijihs Oahin！"],
        "segments": [("你好世界！", True, "+5%")],
    },
    {
        "id": "meme_12_bukinh_news",
        "keys": ["阿米诺斯联邦共和国布津市发来贺电！", "阿米诺斯联邦共和国布津市发来贺电"],
        # Written order: Naideh ialaf Bukinh Ougehgnog Gnabnail Aminoac！
        "segments": [
            ("发来贺电", True, "+8%"),
            ("布津", False, "+5%"),
            ("联邦共和国", True, "+8%"),
            ("曹尼玛", True, "-5%"),
        ],
    },

    # --- Extra Quiz & Demo Clips ---
    {"id": "extra_test_hello", "keys": ["测试（你好）", "测试你好"], "segments": [("测试你好", True, "+5%")]},
    {"id": "extra_world", "keys": ["世界", "Eijihs"], "segments": [("世界", True, "+0%")]},
]


# ---------------------------------------------------------------------------
# Part 2: Build the complete ~405-syllable Reversed Mandarin Pinyin Atlas
# Picks one clean, common, non-polyphone Chinese character per pinyin syllable
# (preferring 1st/2nd tone so syllables stay crisp and clear when reversed).
# ---------------------------------------------------------------------------

def pick_syllable_exemplars() -> dict[str, str]:
    """Select one unambiguous common Hanzi for every valid Mandarin pinyin syllable."""
    # Curated overrides for tricky syllables where edge-tts might prefer a clearer char
    OVERRIDES: dict[str, str] = {
        "a": "阿", "ai": "哀", "an": "安", "ang": "昂", "ao": "熬",
        "ba": "八", "bai": "白", "ban": "班", "bang": "帮", "bao": "包",
        "bei": "杯", "ben": "奔", "beng": "崩", "bi": "逼", "bian": "边",
        "biao": "标", "bie": "憋", "bin": "宾", "bing": "冰", "bo": "波", "bu": "补",
        "ca": "擦", "cai": "猜", "can": "餐", "cang": "仓", "cao": "操",
        "ce": "策", "cen": "参", "ceng": "层", "cha": "叉", "chai": "拆",
        "chan": "搀", "chang": "昌", "chao": "超", "che": "车", "chen": "尘",
        "cheng": "称", "chi": "吃", "chong": "冲", "chou": "抽", "chu": "出",
        "chua": "歘", "chuai": "揣", "chuan": "川", "chuang": "窗", "chui": "吹",
        "chun": "春", "chuo": "戳", "ci": "疵", "cong": "葱", "cou": "凑",
        "cu": "粗", "cuan": "蹿", "cui": "催", "cun": "村", "cuo": "搓",
        "da": "搭", "dai": "呆", "dan": "丹", "dang": "当", "dao": "刀",
        "de": "德", "dei": "得", "den": "扽", "deng": "灯", "di": "低",
        "dia": "嗲", "dian": "颠", "diao": "雕", "die": "爹", "ding": "丁",
        "diu": "丢", "dong": "东", "dou": "兜", "du": "都", "duan": "端",
        "dui": "堆", "dun": "蹲", "duo": "多",
        "e": "鹅", "ei": "诶", "en": "恩", "er": "儿",
        "fa": "发", "fan": "翻", "fang": "方", "fei": "飞", "fen": "分",
        "feng": "风", "fo": "佛", "fou": "否", "fu": "夫",
        "ga": "嘎", "gai": "该", "gan": "干", "gang": "刚", "gao": "高",
        "ge": "哥", "gei": "给", "gen": "根", "geng": "耕", "gong": "工",
        "gou": "沟", "gu": "姑", "gua": "瓜", "guai": "乖", "guan": "关",
        "guang": "光", "gui": "归", "gun": "滚", "guo": "锅",
        "ha": "哈", "hai": "孩", "han": "憨", "hang": "航", "hao": "豪",
        "he": "喝", "hei": "黑", "hen": "痕", "heng": "哼", "hong": "轰",
        "hou": "猴", "hu": "呼", "hua": "花", "huai": "怀", "huan": "欢",
        "huang": "荒", "hui": "灰", "hun": "昏", "huo": "豁",
        "ji": "机", "jia": "家", "jian": "尖", "jiang": "江", "jiao": "交",
        "jie": "街", "jin": "金", "jing": "京", "jiong": "窘", "jiu": "揪",
        "ju": "居", "juan": "捐", "jue": "撅", "jun": "军",
        "ka": "咖", "kai": "开", "kan": "刊", "kang": "康", "kao": "烤",
        "ke": "科", "ken": "肯", "keng": "坑", "kong": "空", "kou": "抠",
        "ku": "枯", "kua": "夸", "kuai": "快", "kuan": "宽", "kuang": "框",
        "kui": "亏", "kun": "昆", "kuo": "阔",
        "la": "拉", "lai": "来", "lan": "兰", "lang": "狼", "lao": "捞",
        "le": "勒", "lei": "雷", "leng": "棱", "li": "梨", "lia": "俩",
        "lian": "连", "liang": "良", "liao": "撩", "lie": "列", "lin": "林",
        "ling": "铃", "liu": "溜", "lo": "咯", "long": "龙", "lou": "楼",
        "lu": "卢", "lv": "驴", "luan": "峦", "lve": "略", "lun": "轮", "luo": "罗",
        "ma": "妈", "mai": "埋", "man": "蛮", "mang": "忙", "mao": "猫",
        "me": "么", "mei": "眉", "men": "门", "meng": "蒙", "mi": "咪",
        "mian": "棉", "miao": "苗", "mie": "咩", "min": "民", "ming": "明",
        "miu": "谬", "mo": "摸", "mou": "谋", "mu": "模",
        "na": "拿", "nai": "奶", "nan": "男", "nang": "囊", "nao": "挠",
        "ne": "呢", "nei": "内", "nen": "嫩", "neng": "能", "ni": "尼",
        "nian": "年", "niang": "娘", "niao": "鸟", "nie": "捏", "nin": "您",
        "ning": "宁", "niu": "牛", "nong": "农", "nou": "耨", "nu": "奴",
        "nv": "女", "nuan": "暖", "nve": "虐", "nuo": "挪",
        "o": "哦", "ou": "欧",
        "pa": "趴", "pai": "拍", "pan": "攀", "pang": "旁", "pao": "抛",
        "pei": "培", "pen": "喷", "peng": "烹", "pi": "批", "pian": "偏",
        "piao": "飘", "pie": "撇", "pin": "拼", "ping": "平", "po": "坡",
        "pou": "剖", "pu": "扑",
        "qi": "七", "qia": "掐", "qian": "千", "qiang": "枪", "qiao": "敲",
        "qie": "切", "qin": "亲", "qing": "青", "qiong": "穷", "qiu": "秋",
        "qu": "区", "quan": "圈", "que": "缺", "qun": "群",
        "ran": "然", "rang": "瓤", "rao": "饶", "re": "热", "ren": "人",
        "reng": "扔", "ri": "日", "rong": "荣", "rou": "柔", "ru": "如",
        "rua": "挼", "ruan": "软", "rui": "瑞", "run": "润", "ruo": "若",
        "sa": "撒", "sai": "腮", "san": "三", "sang": "桑", "sao": "骚",
        "se": "色", "sen": "森", "seng": "僧", "sha": "沙", "shai": "筛",
        "shan": "山", "shang": "商", "shao": "烧", "she": "奢", "shei": "谁",
        "shen": "申", "sheng": "声", "shi": "诗", "shou": "收", "shu": "书",
        "shua": "刷", "shuai": "衰", "shuan": "栓", "shuang": "双", "shui": "水",
        "shun": "顺", "shuo": "说", "si": "丝", "song": "松", "sou": "搜",
        "su": "苏", "suan": "酸", "sui": "虽", "sun": "孙", "suo": "缩",
        "ta": "他", "tai": "台", "tan": "滩", "tang": "汤", "tao": "涛",
        "te": "特", "teng": "疼", "ti": "梯", "tian": "天", "tiao": "挑",
        "tie": "贴", "ting": "厅", "tong": "通", "tou": "偷", "tu": "秃",
        "tuan": "团", "tui": "推", "tun": "吞", "tuo": "拖",
        "wa": "蛙", "wai": "歪", "wan": "弯", "wang": "汪", "wei": "威",
        "wen": "温", "weng": "翁", "wo": "窝", "wu": "屋",
        "xi": "西", "xia": "虾", "xian": "仙", "xiang": "香", "xiao": "消",
        "xie": "些", "xin": "心", "xing": "星", "xiong": "兄", "xiu": "修",
        "xu": "虚", "xuan": "宣", "xue": "靴", "xun": "熏",
        "ya": "丫", "yan": "烟", "yang": "央", "yao": "腰", "ye": "耶",
        "yi": "衣", "yin": "音", "ying": "英", "yo": "哟", "yong": "拥",
        "you": "优", "yu": "鱼", "yuan": "冤", "yue": "约", "yun": "晕",
        "za": "扎", "zai": "灾", "zan": "簪", "zang": "赃", "zao": "遭",
        "ze": "则", "zei": "贼", "zen": "怎", "zeng": "增", "zha": "渣",
        "zhai": "斋", "zhan": "沾", "zhang": "张", "zhao": "招", "zhe": "遮",
        "zhei": "这", "zhen": "真", "zheng": "争", "zhi": "知", "zhong": "中",
        "zhou": "周", "zhu": "猪", "zhua": "抓", "zhuai": "拽", "zhuan": "专",
        "zhuang": "装", "zhui": "追", "zhun": "准", "zhuo": "桌", "zi": "资",
        "zong": "宗", "zou": "走", "zu": "租", "zuan": "钻", "zui": "嘴",
        "zun": "尊", "zuo": "作",
    }

    # Verify overrides with pypinyin and supplement any missing standard syllable
    exemplars: dict[str, str] = dict(OVERRIDES)
    valid_re = re.compile(r"^[a-z]+$")
    # Collect any remaining standard pinyin syllables from CJK Unified Ideographs
    for cp in range(0x4E00, 0x9FA6):
        ch = chr(cp)
        raw = pinyin_dict.get(cp)
        if not raw or "," in raw:
            continue
        py = pinyin(ch, style=Style.NORMAL, v_to_u=False)[0][0].replace("ü", "v")
        if not valid_re.match(py) or py in exemplars:
            continue
        # Only add genuine Mandarin syllables (skip single-consonant nasal interjections like hm/hng)
        if len(py) <= 6 and any(v in py for v in "aeiouv"):
            exemplars[py] = ch

    return dict(sorted(exemplars.items()))


async def generate_all_clips(tmp_dir: Path, sem: asyncio.Semaphore) -> dict[str, str]:
    CLIPS_DIR.mkdir(parents=True, exist_ok=True)
    key_to_path: dict[str, str] = {}

    async def build_one(spec: dict):
        clip_id = spec["id"]
        seg_wavs: list[Path] = []
        for idx, (text, rev, rate) in enumerate(spec["segments"]):
            seg_wav = tmp_dir / f"{clip_id}_seg{idx}.wav"
            await tts_to_wav(text, seg_wav, reverse=rev, rate=rate, sem=sem)
            seg_wavs.append(seg_wav)
        merged_wav = tmp_dir / f"{clip_id}_merged.wav"
        concat_wavs_crossfade(seg_wavs, merged_wav, fade_sec=0.018)
        out_mp3 = CLIPS_DIR / f"{clip_id}.mp3"
        wav_to_mp3(merged_wav, out_mp3, bitrate="48k")
        rel_url = f"audio/clips/{clip_id}.mp3"
        for k in spec["keys"]:
            key_to_path[k] = rel_url
        return clip_id, out_mp3.stat().st_size

    results = await asyncio.gather(*(build_one(s) for s in CLIP_SPECS))
    total_kb = sum(sz for _, sz in results) / 1024
    print(f"[CLIPS] Generated {len(results)} clips ({total_kb:.1f} KB total)")
    return key_to_path


async def generate_pinyin_atlas(tmp_dir: Path, sem: asyncio.Semaphore) -> dict[str, list[float]]:
    exemplars = pick_syllable_exemplars()
    print(f"[ATLAS] Synthesizing {len(exemplars)} reversed Mandarin pinyin syllables...")

    syl_dir = tmp_dir / "syls"
    syl_dir.mkdir(parents=True, exist_ok=True)

    async def gen_syl(py: str, ch: str):
        wav_path = syl_dir / f"{py}.wav"
        await tts_to_wav(ch, wav_path, reverse=True, rate="+15%", sem=sem)
        return py, wav_path

    done = await asyncio.gather(*(gen_syl(py, ch) for py, ch in exemplars.items()))
    done.sort(key=lambda pair: pair[0])

    # Pack all reversed syllable WAVs into one mono 24kHz 16-bit PCM stream
    # with 80ms silence separator so MP3 frames never bleed between neighbors.
    gap_frames = int(SAMPLE_RATE * 0.08)
    gap_bytes = b"\x00\x00" * gap_frames
    lead_bytes = b"\x00\x00" * int(SAMPLE_RATE * 0.05)

    atlas_wav = tmp_dir / "pinyin-atlas.wav"
    offsets: dict[str, list[float]] = {}
    cursor_frames = int(SAMPLE_RATE * 0.05)

    with wave.open(str(atlas_wav), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SAMPLE_RATE)
        wf.writeframes(lead_bytes)

        for py, wav_path in done:
            with wave.open(str(wav_path), "rb") as sf:
                frames = sf.readframes(sf.getnframes())
                nframes = sf.getnframes()
            start_sec = round(cursor_frames / SAMPLE_RATE, 4)
            dur_sec = round(nframes / SAMPLE_RATE, 4)
            offsets[py] = [start_sec, dur_sec]
            wf.writeframes(frames)
            wf.writeframes(gap_bytes)
            cursor_frames += nframes + gap_frames

    wav_to_mp3(atlas_wav, ATLAS_MP3, bitrate="32k")
    atlas_kb = ATLAS_MP3.stat().st_size / 1024
    print(f"[ATLAS] Packed {len(offsets)} syllables into {ATLAS_MP3.name} ({atlas_kb:.1f} KB)")
    return offsets


def write_ts_manifests(key_to_path: dict[str, str], offsets: dict[str, list[float]]):
    manifest_body = (
        "// Auto-generated by scripts/generate-audio.py — do not edit manually.\n"
        "// Pure-static reversed Mandarin audio clips for Soundboard, Blind Box, Quiz, and Proper Nouns.\n\n"
        f"export const AUDIO_CLIP_MAP: Record<string, string> = {json.dumps(key_to_path, ensure_ascii=False, indent=2)};\n\n"
        "export const PROPER_NOUN_CLIPS: Record<string, string> = {\n"
        "  aminoac: 'audio/clips/prop_aminoac.mp3',\n"
        "  aminoacish: 'audio/clips/prop_aminoacish.mp3',\n"
        "  bukinh: 'audio/clips/prop_bukinh.mp3',\n"
        "  hakimi: 'audio/clips/prop_hakimi.mp3',\n"
        "  'nob bang': 'audio/clips/prop_nobbang.mp3',\n"
        "  haimgim: 'audio/clips/prop_haimgim.mp3',\n"
        "  ginjuh: 'audio/clips/prop_ginjuh.mp3',\n"
        "  ibash: 'audio/clips/prop_ibash.mp3',\n"
        "};\n"
    )
    MANIFEST_TS.write_text(manifest_body, encoding="utf-8")

    atlas_body = (
        "// Auto-generated by scripts/generate-audio.py — do not edit manually.\n"
        "// [startSec, durationSec] offsets into public/audio/pinyin-atlas.mp3.\n\n"
        "export const PINYIN_ATLAS_URL = 'audio/pinyin-atlas.mp3';\n\n"
        f"export const PINYIN_ATLAS_OFFSETS: Record<string, [number, number]> = {json.dumps(offsets, ensure_ascii=False)};\n"
    )
    ATLAS_TS.write_text(atlas_body, encoding="utf-8")
    print(f"[TS] Wrote {MANIFEST_TS.relative_to(ROOT)} and {ATLAS_TS.relative_to(ROOT)}")


async def main():
    sem = asyncio.Semaphore(CONCURRENCY)
    with tempfile.TemporaryDirectory(prefix="amistudy_audio_") as tmp:
        tmp_dir = Path(tmp)
        key_to_path = await generate_all_clips(tmp_dir, sem)
        offsets = await generate_pinyin_atlas(tmp_dir, sem)
        write_ts_manifests(key_to_path, offsets)
    print("ALL STATIC AUDIO ASSETS READY!")


if __name__ == "__main__":
    asyncio.run(main())
