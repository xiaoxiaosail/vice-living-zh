// Vice Living - languages (v1.23). phone\app\lang\<code>.txt has a line for each text: "English = translation", with {0}, {1}... for
// what changes in it (a price, a name). The phone page reads the same file (app\lang.js). What the mod shows in the world is put
// together in English and translated here, right before it's drawn: the log, the saves and the phone's requests stay as they were,
// and a text nobody has translated yet shows in English. Names of cars, clothes and furniture are the game's own.
#include "lang.h"
#include "kerosene.h"

#include <unordered_map>

namespace lang {
namespace {
struct Shape { std::vector<std::string> lit; std::vector<int> num; std::vector<char> digits; std::string to; size_t len = 0; };  // lit[0] {num[0]} lit[1] {num[1]} ...; digits: {0#}, a number only
std::unordered_map<std::string, std::string> g_exact, g_seen;
std::vector<Shape> g_shapes;
std::string g_code, g_name, g_choice;
bool g_begun = false;
std::wstring folder() { return util::dataDir() + L"phone\\app\\lang\\"; }
std::wstring choicePath() { return util::dataDir() + L"language.ini"; }

std::vector<std::string> all() {
    std::vector<std::string> v;
    WIN32_FIND_DATAW d;
    const HANDLE f = FindFirstFileW((folder() + L"*.txt").c_str(), &d);
    if (f == INVALID_HANDLE_VALUE) return v;
    do {
        const std::string n = util::toUtf8(d.cFileName);
        if (n.size() == 9) v.push_back(n.substr(0, 5));  // xx-XX.txt
    } while (FindNextFileW(f, &d));
    FindClose(f);
    std::sort(v.begin(), v.end());
    return v;
}
// Windows' own language: that very one, else another of the same tongue (es-ES gets es-MX), else English
std::string automatic() {
    wchar_t w[LOCALE_NAME_MAX_LENGTH] = {};
    if (!LCIDToLocaleName(MAKELCID(GetUserDefaultUILanguage(), SORT_DEFAULT), w, LOCALE_NAME_MAX_LENGTH, 0)) return "";
    const std::string mine = util::toUtf8(w);
    std::string near2;
    for (const std::string& c : all()) {
        if (c == mine) return c;
        if (c.substr(0, 2) == mine.substr(0, 2)) near2 = c;
    }
    return near2;
}
bool split(const std::string& s, Shape& out) {  // the text's {0}, {1#}...: false if it has none
    size_t a = 0;
    for (size_t p = s.find('{'); p != std::string::npos; p = s.find('{', p + 1)) {
        if (p + 2 >= s.size() || s[p + 1] < '0' || s[p + 1] > '9') continue;
        const bool digits = s[p + 2] == '#' && p + 3 < s.size() && s[p + 3] == '}';
        if (!digits && s[p + 2] != '}') continue;
        out.lit.push_back(s.substr(a, p - a)), out.num.push_back(s[p + 1] - '0'), out.digits.push_back(digits), a = p + (digits ? 4 : 3);
    }
    out.lit.push_back(s.substr(a));
    for (const std::string& l : out.lit) out.len += l.size();
    return !out.num.empty();
}
bool number(const std::string& t) {  // $1,250.50, -3, 12
    const size_t a = !t.empty() && strchr("$+-", t[0]) ? 1 : 0;
    return a < t.size() && t[a] >= '0' && t[a] <= '9' && t.find_first_not_of("0123456789.,", a) == std::string::npos;
}
bool fits(const Shape& s, const std::string& t, std::vector<std::string>& got) {
    const std::string &first = s.lit.front(), &last = s.lit.back();
    if (t.size() < s.len || t.compare(0, first.size(), first) != 0 || t.compare(t.size() - last.size(), last.size(), last) != 0) return false;
    size_t a = first.size();
    const size_t end = t.size() - last.size();
    got.clear();
    for (size_t i = 1; i + 1 < s.lit.size(); ++i) {
        const size_t p = t.find(s.lit[i], a);
        if (p == std::string::npos || p + s.lit[i].size() > end) return false;
        got.push_back(t.substr(a, p - a)), a = p + s.lit[i].size();
    }
    got.push_back(t.substr(a, end - a));
    for (size_t i = 0; i < got.size(); ++i) if (s.digits[i] && !number(got[i])) return false;
    return true;
}
std::string whole(const std::string& t, int depth) {
    const auto e = g_exact.find(t);
    if (e != g_exact.end()) return e->second;
    if (depth > 2) return t;
    std::vector<std::string> got;
    for (const Shape& s : g_shapes) {
        if (!fits(s, t, got)) continue;
        std::string out;
        for (size_t i = 0; i < s.to.size(); ++i) {
            if (s.to[i] == '{' && i + 2 < s.to.size() && s.to[i + 2] == '}') {
                for (size_t k = 0; k < s.num.size(); ++k) if (s.num[k] == s.to[i + 1] - '0') { out += whole(got[k], depth + 1); break; }
                i += 2;
            } else out += s.to[i];
        }
        return out;
    }
    return t;
}
// A prompt line is a few texts in a row: "E:  Sit down      Hold E:  Put it in storage"
std::string line(const std::string& t) {
    size_t p = t.find("      ");
    if (p != std::string::npos) {
        size_t q = p;
        while (q < t.size() && t[q] == ' ') ++q;
        return line(t.substr(0, p)) + t.substr(p, q - p) + line(t.substr(q));
    }
    if (g_exact.count(t)) return g_exact[t];
    p = t.find(" \xC2\xB7 ");
    if (p != std::string::npos) return line(t.substr(0, p)) + " \xC2\xB7 " + line(t.substr(p + 4));
    p = t.find(":  ");
    if (p != std::string::npos && p > 0) return whole(t.substr(0, p), 0) + ":  " + line(t.substr(p + 3));
    return whole(t, 0);
}
void read(const std::string& code) {
    g_code = code, g_name.clear(), g_exact.clear(), g_seen.clear(), g_shapes.clear();
    util::writeFile(util::dataDir() + L"phone\\lang.txt", code);  // (the phone host names the app tiles by it, from the next start on)
    if (code.empty()) return;
    int n = 0;
    for (const std::string& raw : util::readLines(folder() + util::toWide(code) + L".txt")) {
        const std::string l = util::trim(raw);
        if (l.empty()) continue;
        if (l[0] == '#') { if (g_name.empty() && l.size() > 2) g_name = util::trim(l.substr(1)); continue; }
        const size_t eq = l.find(" = ");
        if (eq == std::string::npos) continue;
        const std::string en = util::trim(l.substr(0, eq)), to = util::trim(l.substr(eq + 3));
        if (en.empty() || to.empty()) continue;
        ++n;
        Shape s;
        if (split(en, s)) s.to = to, g_shapes.push_back(std::move(s));
        else g_exact[en] = to;
    }
    // the longest first: "{0} homes for sale" before "{0} homes"
    std::stable_sort(g_shapes.begin(), g_shapes.end(), [](const Shape& a, const Shape& b) { return a.len > b.len; });
    if (!n) g_code.clear();
    util::log("language: %s, %d texts", n ? code.c_str() : "English (no file for the one chosen)", n);
}
std::string shown(const char* text) { return show(text ? text : ""); }
}  // namespace

void begin() {
    if (g_begun) return;
    g_begun = true;
    util::Ini ini;
    ini.load(choicePath());
    g_choice = ini.get("language", "auto");
    read(g_choice == "auto" ? automatic() : g_choice == "en" ? "" : g_choice);
    util::g_show = shown;
}
std::string show(const std::string& t) {
    if (g_code.empty() || t.empty()) return t;
    const auto it = g_seen.find(t);
    if (it != g_seen.end()) return it->second;
    if (g_seen.size() > 2000) g_seen.clear();  // (prompts with a distance or a percent in them never end)
    return g_seen[t] = line(t);
}
void text(const char* t, float x, float y, float size, uint32_t rgba, int align) { drawText(g_code.empty() ? t : show(t).c_str(), x, y, size, rgba, align); }
std::string code() { return g_code; }
std::string row() {
    if (g_choice == "auto" || g_choice.empty()) return "Automatic (" + (g_code.empty() ? std::string("English") : g_name) + ")";
    return g_code.empty() ? "English" : g_name;
}
std::string next() {
    std::vector<std::string> v{"auto", "en"};
    for (const std::string& c : all()) v.push_back(c);
    const auto at = std::find(v.begin(), v.end(), g_choice);
    g_choice = at == v.end() || at + 1 == v.end() ? v[0] : *(at + 1);
    util::Ini ini;
    ini.set("language", g_choice);
    ini.save(choicePath(), "# Vice Living's language: auto (Windows' own), en, or a file of phone\\app\\lang\n");
    read(g_choice == "auto" ? automatic() : g_choice == "en" ? "" : g_choice);
    return "Language: " + row();
}
std::string lab(const std::string& sub, const std::string& arg) {
    if (sub == "next") return next();
    if (sub == "show") return show(arg);
    if (sub == "set") { g_choice = arg; read(arg == "auto" ? automatic() : arg == "en" ? "" : arg); return row(); }  // (not kept)
    return util::fmt("%s; %zu texts, %zu with parts", row().c_str(), g_exact.size(), g_shapes.size());
}
}  // namespace lang
