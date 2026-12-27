// Vice Living - trouble at your place (v1.23). Now and then somebody starts something at a business of yours while you're out in the
// world. Whoever works there calls you: drive over before the time is up, tell them to leave (E) or settle it another way, and the
// place's rating goes up. Too late, and they've got away with a quarter of the day's takings. Good security often deals with it alone.
//
// Not in the relaxed economy, not on missions, with the police after you, at home or on a job for a business; once a day at most.
// trouble=0 in businesses.ini turns it off.
#include "kerosene.h"
#include "engine.h"
#include "parts.h"
#include "story.h"
#include "labels.h"

#include <algorithm>
#include <cmath>
#include <random>

namespace homes { std::string homeHereId(); std::string moneyText(int64_t v); }
namespace bank { void tell(const std::string& from, const std::string& plain, const std::string& text, bool first = false); }
namespace phone { void touch(); }
namespace biz {  // businesses.cpp
int placeCount();
std::string placeName(int i);
Vector3 placeAt(int i);
bool frontSpot(Vector3 place, Vector3* spot);
bool troubleCan(int i, Vector3* at);                     // one of yours, open now, and its height is known
bool troubleMine(int i);                                 // still yours
bool troubleOn();                                        // it's wanted at all, and you aren't on a job for a business
std::string guardedNow(int i);                           // who of your people dealt with it, "" when nobody did
std::string anybodyAt(int i);                            // who calls you, "" when nobody works there
int guardSkill(int i);
int64_t troubleOver(int i, bool saved);                  // rating and takings; what was lost
}

namespace trouble {
namespace {
enum Stage { None, Called, There, Fight, Gone };
struct Him { Ped e{}; bool out = false; };
Stage g_stage = None;
int g_place = -1, g_blip = 0, g_hour = -1, g_day = -1, g_visit = 0;
double g_till = 0, g_tick = 0, g_since = 0, g_warned = 0;
Vector3 g_at{}, g_front{};
std::vector<Him> g_them;
std::vector<Ped> g_left;      // who lies there or walks off: taken away once you've gone
std::string g_caller;
bool g_making = false;
std::mt19937 g_rng{GetTickCount() ^ 0x7120u};

void say(const std::string& from, const std::string& text) {  // from one of your people it's a text message of theirs
    if (from == "Vice Living") bank::tell(from, text, "");
    else bank::tell(from, from + ": " + text, text, true);
}
engine::Handle H(const Entity& e) { return engine::Handle{e.a, e.b}; }
float flat(const Vector3& a, const Vector3& b) { return std::hypot(a.x - b.x, a.y - b.y); }
void mark(const Vector3& at) {
    if (!engine::blips::available()) return;
    const engine::Vec3 v{at.x, at.y, at.z};
    if (g_blip && engine::blips::exists(g_blip)) { engine::blips::moveTo(g_blip, v); return; }
    g_blip = engine::blips::addAt(v, util::joaat("blip_style_objective"));
    engine::blips::setPriority(g_blip, 10);
    labels::nameBlip(g_blip, "trouble", "Trouble at " + biz::placeName(g_place));  // (named, it's also known after the mod is loaded again)
}
void unmark() { if (g_blip) engine::blips::remove(g_blip); g_blip = 0; }
void letThemGo() {
    for (Him& h : g_them) if (game::exists(h.e)) {
        if (!engine::ped::isDown(H(h.e))) engine::ped::clearTasks(H(h.e), false), TASK::TASK_WANDER_STANDARD(h.e, 0.f, 0);
        g_left.push_back(h.e);
    }
    g_them.clear();
}
void callOff(const char* why, bool tell) {  // nobody wins, nothing lost: a mission began, a save was loaded, the place was sold
    util::log("trouble: called off (%s)", why);
    if (tell) say("Vice Living", "It has calmed down at " + biz::placeName(g_place) + " by itself.");
    unmark(), letThemGo(), g_stage = Gone, g_place = -1, ++g_visit;
    phone::touch();
}
void over(bool saved, const char* why) {
    util::log("trouble: over at %s: %s (%s)", biz::placeName(g_place).c_str(), saved ? "dealt with" : "they got away with it", why);
    const std::string name = biz::placeName(g_place), who = g_caller.empty() ? "Vice Living" : g_caller;
    const int64_t lost = biz::troubleOver(g_place, saved);
    if (saved) say(who, g_caller.empty() ? "It's quiet again at " + name + ". People noticed: its rating went up." : "That's the last we'll see of them. Thank you, boss! (" + name + ": rating up)");
    else say(who, "They're gone, and so is " + homes::moneyText(lost) + " of today's takings at " + name + ".");
    unmark(), letThemGo(), g_stage = Gone, g_place = -1, ++g_visit;
    phone::touch();
}
bool begin(int i, const Vector3& at) {
    const Vector3 me = game::coords(game::me());
    if (const std::string who = biz::guardedNow(i); !who.empty()) {
        util::log("trouble: %s dealt with it at %s", who.c_str(), biz::placeName(i).c_str());
        say(who, "Some guys were making trouble at " + biz::placeName(i) + ". They won't be back.");
        biz::troubleOver(i, true);
        return true;
    }
    g_place = i, g_at = at, g_stage = Called, g_since = util::now(), g_warned = 0, ++g_visit;
    const double secs = std::clamp(double(flat(at, me)) / 9.0 + 120.0, 240.0, 600.0);
    g_till = g_since + secs;
    g_caller = biz::anybodyAt(i);
    mark(at);
    const std::string name = biz::placeName(i), mins = util::fmt("%d minutes", int(secs / 60));
    say(g_caller.empty() ? "Vice Living" : g_caller, g_caller.empty() ? "Somebody is making trouble at " + name + ". You have " + mins + " to get there: it's marked on the map."
                                                                              : "Boss, there are guys making trouble here at " + name + "! Can you get here in " + mins + "?");
    util::log("trouble: at %s, %.0f m away, %.0f s", name.c_str(), flat(at, me), secs);
    phone::touch();
    return true;
}
void bringThem() {
    jobs::post("trouble", [visit = g_visit, place = g_place, held = parts::held(g_making)] {
        Vector3 f;
        if (visit != g_visit) return;
        if (!biz::frontSpot(biz::placeAt(place), &f)) f = game::vec(g_at.x, g_at.y, g_at.z);
        g_front = f;
        static const char* const looks[] = {"a_m_y_aa_localnightlife_casual_mixed_mid_00", "a_m_y_aa_genpop_casual_mixed_mid_00", "a_m_y_aa_nightlife_casual_mixed_mid_00"};
        const int n = 2, first = int(g_rng() % 3);
        for (int k = 0; k < n && visit == g_visit; ++k) {
            const uint64_t key = util::modelKey(looks[(first + k) % 3]);
            Ped e{};
            std::string why = "their model didn't load";
            const float x = f.x + (k ? 0.9f : -0.9f), way = k ? 1.5708f : -1.5708f;  // face to face
            if (!game::loadModel(key, 6000) || !vspawn::ped(key, game::vec(x, f.y, f.z + 0.05f), way, &e, &why)) { util::log("trouble: one didn't come: %s", why.c_str()); continue; }
            if (visit != g_visit) { game::deleteEntity(e); return; }
            engine::entity::keep(H(e)), engine::ped::ignoreEvents(H(e));
            ENTITY::SET_ENTITY_VISIBLE(e, TRUE);  // the game makes them hidden
            parts::made(e.a, e.b, key);
            WAIT(0);
            if (visit != g_visit) { game::deleteEntity(e); return; }
            TASK::TASK_START_SCENARIO_IN_PLACE_HASH(e, k ? 0x27800188u : 0x240964F6u, -1, TRUE, 0, -1.0f, FALSE);  // Wait, Arms Crossed
            g_them.push_back({e, false});
        }
        util::log("trouble: %zu of them at %.1f %.1f %.1f", g_them.size(), f.x, f.y, f.z);
        if (visit != g_visit) return;
        if (g_them.empty()) return callOff("nobody could be made", true);
        g_stage = There, mark(f);
    });
}
void fight(const char* why) {
    if (g_stage != There) return;
    g_stage = Fight, g_since = util::now();
    util::log("trouble: a fight (%s)", why);
    for (Him& h : g_them) if (game::exists(h.e)) engine::ped::clearTasks(H(h.e), true), engine::ped::fight(H(h.e), H(game::me()));
}
void walkOff() {
    g_stage = Fight, g_since = util::now();
    const Vector3 me = game::coords(game::me());
    for (Him& h : g_them) {
        if (!game::exists(h.e)) continue;
        const Vector3 c = game::coords(h.e);
        const float d = std::max(0.5f, flat(c, me));
        h.out = true;
        engine::ped::clearTasks(H(h.e), false);
        TASK::TASK_GO_TO_COORD_ANY_MEANS(h.e, game::vec(c.x + (c.x - me.x) / d * 60.f, c.y + (c.y - me.y) / d * 60.f, c.z), 1.4f, Entity{}, FALSE, 0, -1.f);
    }
}
}  // namespace

bool isThem(const Entity& e) {
    for (const Him& h : g_them) if (h.e.a == e.a && h.e.b == e.b) return true;
    for (const Ped& p : g_left) if (p.a == e.a && p.b == e.b) return true;
    return false;
}
std::string hereId() { return g_stage == None || g_stage == Gone || g_place < 0 ? std::string() : std::to_string(g_place); }
int placeNow() { return g_stage == None || g_stage == Gone ? -1 : g_place; }
bool spot(const Vector3& me, Vector3* at, std::string* label) {
    if (g_stage != There) return false;
    for (const Him& h : g_them) {
        if (!game::exists(h.e) || game::dist(game::coords(h.e), me) > 2.6f) continue;
        *at = game::coords(h.e), *label = "Troublemakers at " + biz::placeName(g_place);
        return true;
    }
    return false;
}
void tellThem() {  // E: they go, or they don't. A gun in your hand and good security help
    if (g_stage != There) return;
    const uint32_t held = engine::weapon::held(H(game::me()));
    const int chance = std::min(90, 45 + 8 * biz::guardSkill(g_place) + (engine::weapon::isGun(held) ? 35 : 0));
    if (int(g_rng() % 100) < chance) util::notify("\"All right, all right. We're going.\""), util::log("trouble: they go (%d%%)", chance), walkOff();
    else util::notify("\"Who's going to make us? You?\""), fight("they won't go");
}

void tick(double now) {
    if (now < g_tick) return;
    g_tick = now + 0.25;
    const Ped me = game::me();
    static bool loaded = false;  // a save was loaded: whoever was there is gone
    if (!parts::settled()) { loaded = true; return; }
    if (loaded) { loaded = false; if (g_stage != None && g_stage != Gone) return callOff("a save was loaded", false); }
    if (!game::exists(me) || STREAMING::IS_PLAYER_SWITCH_IN_PROGRESS()) return;
    const Vector3 at = game::coords(me);
    for (size_t i = 0; i < g_left.size();) {
        if (game::exists(g_left[i]) && game::dist(game::coords(g_left[i]), at) < 45.f) { ++i; continue; }
        if (game::exists(g_left[i])) game::deleteEntity(g_left[i]);
        g_left.erase(g_left.begin() + long(i));
    }
    if (g_stage == None || g_stage == Gone) {
        const int hour = CLOCK::GET_CLOCK_HOURS(), day = CLOCK::GET_CLOCK_DAY_OF_MONTH();
        if (hour == g_hour) return;
        const bool first = g_hour < 0;
        g_hour = hour;
        if (first || day == g_day || int(g_rng() % 100) >= 3) return;
        if (!biz::troubleOn() || story::on() || PLAYER::GET_PLAYER_WANTED_LEVEL(me) > 0 || ENTITY::IS_ENTITY_DEAD(me) || !homes::homeHereId().empty()) return;
        std::vector<std::pair<int, Vector3>> can;
        for (int i = 0; i < biz::placeCount(); ++i) {
            Vector3 p;
            if (biz::troubleCan(i, &p) && flat(p, at) > 150.f && flat(p, at) < 2500.f) can.push_back({i, p});
        }
        if (can.empty()) return;
        g_day = day;
        const auto& c = can[g_rng() % can.size()];
        begin(c.first, c.second);
        return;
    }
    if (g_blip && !engine::blips::exists(g_blip)) g_blip = 0, mark(g_stage == Called ? g_at : g_front);
    if (!biz::troubleMine(g_place)) return callOff("it isn't yours any more", false);
    if (story::on()) return callOff("a mission", true);
    if (ENTITY::IS_ENTITY_DEAD(me)) return over(false, "you went down");
    if (g_stage == Called) {
        if (now > g_till) return over(false, "too late");
        if (g_warned == 0 && g_till - now < 60) g_warned = now, util::notify("A minute left to get to %s", biz::placeName(g_place).c_str());
        if (!g_making && g_them.empty() && flat(at, g_at) < 75.f) bringThem();
        return;
    }
    // they're there
    if (flat(at, g_front) > 160.f) return over(false, "you left");
    if (g_stage == There) {
        if (now > g_till + 90) return over(false, "you only watched");
        for (const Him& h : g_them)
            if (game::exists(h.e) && (engine::ped::isDown(H(h.e)) || engine::entity::damagedBy(H(h.e), H(me)))) return fight("you hit one of them");
        return;
    }
    bool left = false;
    for (Him& h : g_them) {
        if (!game::exists(h.e) || engine::ped::isDown(H(h.e)) || flat(game::coords(h.e), g_front) > (h.out ? 18.f : 45.f)) continue;
        left = true;
        if (h.out && engine::entity::damagedBy(H(h.e), H(me))) h.out = false, engine::ped::fight(H(h.e), H(me));  // hit while walking away: that's asking for it
    }
    if (!left) return over(true, "they're gone");
    if (now - g_since > 180) return over(true, "long enough");
}

std::string lab(const std::string& sub, const std::string& arg) {
    if (sub == "start") {  // start N (its place in the list; biz test prints it)
        const int i = atoi(arg.c_str());
        Vector3 p;
        if (!biz::troubleCan(i, &p)) return "not there: yours, open, and visited once";
        return begin(i, p) ? "started" : "not started";
    }
    if (sub == "talk") { tellThem(); return "said it"; }
    if (sub == "late") { g_till = 0; return "time's up"; }
    static const char* const kStage[] = {"none", "called", "there", "fight", "gone"};
    std::string s = util::fmt("%s, place %d, %zu of them, %.0f s left", kStage[g_stage], g_place, g_them.size(), g_stage == Called ? g_till - util::now() : 0.0);
    for (const Him& h : g_them) if (game::exists(h.e)) { const Vector3 c = game::coords(h.e); s += util::fmt("; at %.1f %.1f %.1f%s", c.x, c.y, c.z, !ENTITY::IS_ENTITY_VISIBLE(h.e) ? " HIDDEN" : engine::ped::isDown(H(h.e)) ? " down" : ""); }
    return s;
}
}  // namespace trouble
