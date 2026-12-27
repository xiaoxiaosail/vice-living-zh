// Vice Living - staff (v1.23): see staff.h. Plain sums and names, nothing of the game in here.
#include "staff.h"
#include "kerosene.h"
#include <algorithm>
#include <random>

namespace staff {
namespace {
const char* const kFirst[] = {"Maya", "Andre", "Rosa", "Deshawn", "Yolanda", "Marcus", "Inés", "Tariq", "Bianca", "Leon", "Camila", "Hector", "Naomi", "Pierre", "Shanice", "Rafael",
                              "Gloria", "Curtis", "Lucille", "Omar", "Paola", "Reggie", "Dolores", "Vince", "Keisha", "Ernesto", "Marlene", "Jamal", "Beatriz", "Wendell", "Celeste", "Duane",
                              "Xiomara", "Otis", "Renée", "Alonzo", "Mercedes", "Floyd", "Imani", "Gus"};
const char* const kLast[] = {"Torres", "Baptiste", "Whitfield", "Navarro", "Pruitt", "Delacroix", "Okafor", "Mendez", "Hollis", "Castellano", "Boudreaux", "Rivers", "Santana", "Kowalski", "Ortega", "Lacroix",
                             "Tillman", "Figueroa", "Bates", "Villanueva", "Mercer", "Joseph", "Quintero", "Sutton", "Ybarra", "Franklin", "Moreau", "Pacheco", "Grady", "Solano", "Crowe", "Valdés"};
uint32_t mix(const std::string& id, int date) { uint32_t h = util::joaat(id.c_str()); h ^= uint32_t(date) * 2654435761u; return h ^ (h >> 15); }
int best(const std::vector<Worker>& w, int role) { int b = 0; for (const Worker& x : w) if (x.role == role) b = std::max(b, x.skill); return b; }
int sum(const std::vector<Worker>& w, int role) { int s = 0; for (const Worker& x : w) if (x.role == role) s += x.skill; return s; }
}  // namespace

bool woman(const std::string& name) {  // (the list above goes by turns: hers, his)
    const std::string first = name.substr(0, name.find(' '));
    for (size_t i = 0; i < std::size(kFirst); ++i) if (first == kFirst[i]) return i % 2 == 0;
    return util::joaat(name.c_str()) % 2 == 0;
}
const char* roleName(int role) { return role == Stock ? "Stockroom" : role == Guard ? "Security" : "Counter"; }
int places(int level) { return 1 + std::clamp(level, 0, 3); }

// At the counter: 4% more takings a skill point. Each one after the best adds 3%: there's one till.
int takingsPercent(const std::vector<Worker>& w) { const int b = best(w, Counter); return b * 4 + (sum(w, Counter) - b) * 3; }
int savedPercent(const std::vector<Worker>& w) { return std::min(50, sum(w, Stock) * 6); }
int extraDays(const std::vector<Worker>& w) { return (best(w, Stock) + 1) / 2; }
int guardPercent(const std::vector<Worker>& w) { const int b = best(w, Guard); return b ? std::min(95, 45 + b * 10) : 0; }
std::string what(const Worker& w) {
    const std::vector<Worker> one{w};
    if (w.role == Stock) return util::fmt("a restock lasts %d day%s longer, running costs %d%% lower", extraDays(one), extraDays(one) == 1 ? "" : "s", savedPercent(one));
    if (w.role == Guard) return util::fmt("stops %d%% of break-ins and shoplifters", guardPercent(one));
    return util::fmt("takings +%d%%", takingsPercent(one));
}
int64_t wage(const Worker& w, int64_t base) {
    const int64_t v = base * (w.role == Guard ? 1 + w.skill : w.role == Stock ? 2 + w.skill : 2 + 2 * w.skill) / 100;  // each brings in a little more than they cost
    return std::max<int64_t>(20, (v + 5) / 10 * 10);
}
int64_t wages(const std::vector<Worker>& w, int64_t base) { int64_t t = 0; for (const Worker& x : w) t += wage(x, base); return t; }

std::vector<Worker> at(const util::Ini& ini, const std::string& id) {
    std::vector<Worker> out;
    for (const std::string& e : util::split(ini.get("staff." + id), ';')) {
        const std::vector<std::string> f = util::split(e, ':');
        if (f.size() < 5 || f[4].empty()) continue;
        Worker w;
        w.role = std::clamp(atoi(f[0].c_str()), 0, kRoles - 1), w.skill = std::clamp(atoi(f[1].c_str()), 1, kTopSkill);
        w.days = std::max(0, atoi(f[2].c_str())), w.unpaid = std::max(0, atoi(f[3].c_str())), w.name = f[4];
        out.push_back(w);
    }
    return out;
}
void set(util::Ini& ini, const std::string& id, const std::vector<Worker>& w) {
    std::string s;
    for (const Worker& x : w) s += util::fmt("%s%d:%d:%d:%d:%s", s.empty() ? "" : ";", x.role, x.skill, x.days, x.unpaid, x.name.c_str());
    ini.set("staff." + id, s);
}

std::vector<Worker> applicants(const std::string& id, int date, const std::vector<Worker>& hired) {
    std::mt19937 rng(mix(id, date));
    std::vector<Worker> out;
    for (int k = 0; k < 5; ++k) {  // one for each job at least, and never a name twice
        Worker w;
        w.role = k < kRoles ? k : int(rng() % kRoles);
        const int r = int(rng() % 100);
        w.skill = r < 40 ? 1 : r < 75 ? 2 : r < 94 ? 3 : 4;  // the best are made, not hired
        w.name = std::string(kFirst[rng() % std::size(kFirst)]) + " " + kLast[rng() % std::size(kLast)];
        const auto same = [&](const Worker& x) { return x.name == w.name; };
        if (std::none_of(out.begin(), out.end(), same) && std::none_of(hired.begin(), hired.end(), same)) out.push_back(w);
    }
    return out;
}
}  // namespace staff
