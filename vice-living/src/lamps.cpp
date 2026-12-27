// lamps.cpp: lamps at home (v1.23). Look at one, E: on or off, hold E: another color. The game has its own calls for an object's lights
// (a switch, a color, a brightness); what you chose for the house's own lamps is kept in home-lamps.txt, a bought one keeps it with the piece.
#include "lamps.h"
#include "doors.h"

namespace lamps {
namespace {
struct Color { const char* name; int r, g, b; };
const Color kColors[] = {{"Warm white", 255, 176, 100}, {"Cool white", 210, 228, 255}, {"Red", 255, 36, 24},  {"Orange", 255, 112, 16}, {"Yellow", 255, 205, 50},
                         {"Green", 50, 255, 70},        {"Teal", 24, 235, 200},        {"Blue", 40, 84, 255}, {"Purple", 146, 44, 255}, {"Pink", 255, 52, 164}};
constexpr int kCount = int(sizeof(kColors) / sizeof(kColors[0]));
struct Kept { std::string home; uint64_t key; Vector3 at; int state; };
std::vector<Kept> g_kept;
bool g_read = false;
std::wstring path() { return util::dataDir() + L"home-lamps.txt"; }
void readKept() {
    if (g_read) return;
    g_read = true;
    for (const std::string& raw : util::readLines(path())) {
        const auto f = util::split(raw, '|');
        if (raw.empty() || raw[0] == '#' || f.size() < 6) continue;
        g_kept.push_back({f[0], strtoull(f[1].c_str(), nullptr, 16), game::vec(strtof(f[2].c_str(), nullptr), strtof(f[3].c_str(), nullptr), strtof(f[4].c_str(), nullptr)), atoi(f[5].c_str())});
    }
}
void write() {
    std::string out = "# Vice Living: the lamps that came with your homes, as you left them. home|model|x|y|z|1 = off, 2 = the first color, 4 = the next...\n";
    for (const Kept& k : g_kept) out += util::fmt("%s|%016llX|%.2f|%.2f|%.2f|%d\n", k.home.c_str(), (unsigned long long)k.key, k.at.x, k.at.y, k.at.z, k.state);
    util::writeFile(path(), out);
}
Kept* find(const std::string& home, uint64_t key, const Vector3& at) {
    readKept();
    for (Kept& k : g_kept) if (k.key == key && k.home == home && game::dist(k.at, at) < 0.25f) return &k;
    return nullptr;
}
}  // namespace

bool isOff(int state) { return state & 1; }
int nextColor(int state) { return ((state >> 1) % kCount + 1) << 1; }  // (another color switches it on)
const char* colorName(int state) { return state >> 1 ? kColors[(state >> 1) - 1 < kCount ? (state >> 1) - 1 : 0].name : "Its own color"; }
void put(const Entity& e, int state) {
    ENTITY::_SET_ENTITY_LIGHTS_ENABLED(e, isOff(state) ? FALSE : TRUE);
    if (const int c = state >> 1; c > 0 && c <= kCount && !isOff(state)) color(e, kColors[c - 1].r, kColors[c - 1].g, kColors[c - 1].b);
}
void color(const Entity& e, int r, int g, int b) { GRAPHICS::_SET_LIGHTS_COLOR_FOR_ENTITY(e, r, g, b); }
void power(const Entity& e, float p) { GRAPHICS::_SET_LIGHTS_INTENSITY_FOR_ENTITY(e, p); }
int kept(const std::string& home, uint64_t key, const Vector3& at) {
    const Kept* k = find(home, key, at);
    return k ? k->state : 0;
}
void keep(const std::string& home, uint64_t key, const Vector3& at, int state) {
    if (Kept* k = find(home, key, at)) k->state = state;
    else g_kept.push_back({home, key, at, state});
    g_kept.erase(std::remove_if(g_kept.begin(), g_kept.end(), [](const Kept& k) { return k.state == 0; }), g_kept.end());
    write();
}
bool anyKept(const std::string& home) {
    readKept();
    return std::any_of(g_kept.begin(), g_kept.end(), [&](const Kept& k) { return k.home == home; });
}
}  // namespace lamps
