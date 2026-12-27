// clips.cpp: one of the game's own animations, played on somebody (v1.23).
// The game's task for this (PLAY_ENTITY_SCRIPTED_ANIM) takes a block of settings. How that block is laid out was read from the
// game's own code (build 1.0.2.1): the native at +0x44C15B0 hands it to +0x44F2930, whose task at +0x4A4E870 copies it field
// by field; the fields below are in that order. Names of dictionaries and clips: the public lists of ragetools/vi-data.
#include "clips.h"

#include <cstring>
#include <sstream>

namespace clips {
namespace {
#pragma pack(push, 4)
struct Settings {
    uint64_t head = 0;                 // 00
    uint32_t dict = 0, clip = 0;       // 08 0C
    float from = 0.f, speed = 1.f;     // 10 14
    float weight = 1.f;                // 18
    uint32_t filter = 0;               // 1C  0: the whole body
    float in = 0.25f, out = 0.25f;     // 20 24
    int32_t ms = -1;                   // 28  -1: once through
    uint32_t x2c = 0, x30 = 0;         // 2C 30
    uint32_t x34 = 0;                  // 34
    uint64_t a = 0, b = 0, c = 0;      // 38 40 48  switches
    float x50 = -1.f;                  // 50
    uint32_t x54 = 0;                  // 54
    float rest[42] = {};               // 58..: an offset, a turn and more; 0: none
};
#pragma pack(pop)
static_assert(sizeof(Settings) == 0x100, "as the game reads it");
int key(const char* s) { return int(util::joaat(s)); }
}  // namespace

bool two = false;
bool load(const char* dict, int ms) {
    const int k = key(dict);
    for (const uint64_t end = GetTickCount64() + ms; !STREAMING::HAS_ANIM_DICT_LOADED(k);) {
        if (GetTickCount64() > end) return false;
        STREAMING::REQUEST_ANIM_DICT(k);
        WAIT(50);
    }
    return true;
}
void drop(const char* dict) { STREAMING::REMOVE_ANIM_DICT(key(dict)); }
void play(const Entity& e, const char* dict, const char* clip, const How& how) {
    alignas(16) Settings s;
    s.dict = uint32_t(key(dict)), s.clip = uint32_t(key(clip));
    s.from = how.from, s.speed = how.speed, s.weight = how.weight, s.in = how.in, s.out = how.out, s.ms = how.ms;
    s.a = how.a, s.b = how.b, s.c = how.c;
    TASK::PLAY_ENTITY_SCRIPTED_ANIM(e, reinterpret_cast<Any>(&s));
}
bool playing(const Entity& e, const char* dict, const char* clip) { return ENTITY::IS_ENTITY_PLAYING_ANIM(e, key(dict), key(clip), 1) != FALSE; }
void stop(const Entity& e, const char* dict, const char* clip, float out) { TASK::STOP_ANIM_TASK(e, key(dict), key(clip), out); }

// clip DICT NAME [ms=N] [a=X] [b=X] [c=X] [speed=F] [from=F]: play it where you stand; a second on, and at the end, says whether it runs and
// how far it moved you.  clip stop DICT NAME
std::string command(const std::string& line) {
    std::istringstream in(line);
    std::string dict, name, w;
    in >> dict >> name;
    if (dict == "stop" && in >> w) { jobs::post("clip stop", [d = name, n = w] { stop(game::me(), d.c_str(), n.c_str()); }); return "stopping"; }
    if (dict.empty() || name.empty()) return "clip DICT NAME [ms=] [a=] [b=] [c=] [speed=] [from=]";
    How h;
    while (in >> w) {
        const size_t q = w.find('=');
        if (q == std::string::npos) continue;
        const std::string k = w.substr(0, q), v = w.substr(q + 1);
        if (k == "ms") h.ms = atoi(v.c_str());
        else if (k == "a") h.a = strtoull(v.c_str(), nullptr, 0);
        else if (k == "b") h.b = strtoull(v.c_str(), nullptr, 0);
        else if (k == "c") h.c = strtoull(v.c_str(), nullptr, 0);
        else if (k == "speed") h.speed = float(atof(v.c_str()));
        else if (k == "from") h.from = float(atof(v.c_str()));
    }
    jobs::post("clip", [dict, name, h] {
        const Ped me = game::me();
        const Vector3 at = game::coords(me);
        const double t0 = util::now();
        if (!load(dict.c_str())) return util::log("clip: %s: not there", dict.c_str());
        const double t1 = util::now();
        play(me, dict.c_str(), name.c_str(), h);
        WAIT(1000);
        const bool on = playing(me, dict.c_str(), name.c_str());
        const Vector3 p = game::coords(me);
        util::log("clip: %s %s: loaded in %.0f ms; a second on: %s; moved %.2f %.2f %.2f, heading %.2f", dict.c_str(), name.c_str(), (t1 - t0) * 1000, on ? "playing" : "NOT playing", p.x - at.x, p.y - at.y,
                  p.z - at.z, game::heading(me));
        if (!on) return;
        while (util::now() - t1 < 40 && playing(me, dict.c_str(), name.c_str())) WAIT(100);
        const Vector3 q = game::coords(me);
        util::log("clip: %s: over after %.1f s; moved %.2f %.2f %.2f, heading %.2f", name.c_str(), util::now() - t1, q.x - at.x, q.y - at.y, q.z - at.z, game::heading(me));
        drop(dict.c_str());
    });
    return "playing it";
}
}  // namespace clips
