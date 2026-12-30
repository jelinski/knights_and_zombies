/** Polish texts. Every language file has the same structure, see index.js. */

/** 1 pole, 2 pola, 5 pól, 12 pól, 22 pola. */
function count(n, one, few, many) {
  if (n === 1) return `${n} ${one}`;
  const last = n % 10;
  const teen = n % 100 > 10 && n % 100 < 20;
  return `${n} ${last > 1 && last < 5 && !teen ? few : many}`;
}
const tiles = (n) => count(n, 'pole', 'pola', 'pól');
const slots = (n) => count(n, 'ruch', 'ruchy', 'ruchów');
const damages = (n) => count(n, 'obrażenie', 'obrażenia', 'obrażeń');

const fighters = {
  knight: {
    name: 'Rycerz',
    title: 'Tarcza królestwa',
    bio: 'Lśniąca zbroja, miecz i tarcza, która zatrzyma prawie wszystko. Cierpliwy i trudny do złamania.',
    arena: 'Zamek',
    commands: { attack: 'Miecz', block: 'Tarcza', special: 'Cios tarczą' },
  },
  zombie: {
    name: 'Zombie',
    title: 'Prosto z grobu',
    bio: 'Jego pazury są słabe, ale trucizna nie odpuszcza. Chwyta każdego, kto próbuje trzymać się z daleka.',
    arena: 'Cmentarz',
    commands: { attack: 'Pazury', block: 'Garda', special: 'Chwyt' },
  },
  mage: {
    name: 'Mag',
    title: 'Strażnik biblioteki',
    bio: 'Z daleka miota kulami ognia, a z bliska mocno bije kosturem. Kruchy i bezradny, gdy roztrwoni manę.',
    arena: 'Biblioteka',
    commands: { attack: 'Kostur', block: 'Bariera', special: 'Kula ognia' },
  },
  thief: {
    name: 'Złodziejka',
    title: 'Cień lasu',
    bio: 'Jej sztylety nic nie kosztują i trafiają, zanim zdążysz się odsunąć. Nigdy nie blokuje, po prostu jej tam nie ma.',
    arena: 'Las',
    commands: { attack: 'Sztylety', dodge: 'Odskok', special: 'Atak z doskoku' },
  },
  orc: {
    name: 'Ork',
    title: 'Wódz obozu wojennego',
    bio: 'Zbyt dumny, by blokować, i zbyt ciężki, by skakać. Topór jest powolny, ale sięga daleko i bije mocniej niż cokolwiek innego.',
    arena: 'Obóz wojenny',
    commands: { attack: 'Cios toporem', special: 'Kopniak' },
  },
};

/** The same words in other cases: whom somebody beats, whose fighter it is, and what somebody uses. */
const CASES = {
  knight: { whom: 'Rycerza', your: 'Twój', yours: 'twojego', uses: { attack: 'miecza', special: 'ciosu tarczą' } },
  zombie: { whom: 'Zombie', your: 'Twój', yours: 'twojego', uses: { attack: 'pazurów', special: 'chwytu' } },
  mage: { whom: 'Maga', your: 'Twój', yours: 'twojego', uses: { attack: 'kostura', special: 'kuli ognia' } },
  thief: { whom: 'Złodziejkę', your: 'Twoja', yours: 'twoją', uses: { attack: 'sztyletów', special: 'ataku z doskoku' } },
  orc: { whom: 'Orka', your: 'Twój', yours: 'twojego', uses: { attack: 'ciosu toporem', special: 'kopniaka' } },
};

const potions = {
  healing: { name: 'Mikstura leczenia', effect: ({ heal }) => `Przywraca ${heal} PŻ.` },
  rage: { name: 'Mikstura szału', effect: ({ damage }) => `Twoje ciosy zadają o ${damages(damage)} więcej do końca rundy.` },
  stone: { name: 'Mikstura kamienia', effect: ({ armor }) => `Ciosy przeciwko tobie zadają o ${damages(armor)} mniej do końca rundy.` },
};

const DRINKS = { healing: 'miksturę leczenia', rage: 'miksturę szału', stone: 'miksturę kamienia' };

/** The opponent at the start of a sentence: the name of the player, or else the fighter. */
const opponent = ({ name, character }) => name || fighters[character].name;

/** Who does something: "Używasz", "Ork używa" or "Anna używa". */
const does = (who, mine, theirs) => (who.you ? mine : `${opponent(who)} ${theirs}`);

export default {
  name: 'Polski',
  title: 'Rycerze i\u00a0Zombie',

  menu: {
    tagline: 'Zaplanuj w tajemnicy pięć ruchów i patrz, jak plany się zderzają. Zmierz się ze znajomym lub z komputerem.',
    playAlone: 'Graj z komputerem',
    playFriend: 'Graj ze znajomym',
    howToPlay: 'Jak grać',
    back: 'Wróć do menu',
    language: 'Język',
    madeWith: 'Stworzone metodą vibe coding z ',
    friendLeft: 'Przeciwnik opuścił grę.',
  },

  friend: {
    step: (n) => `Krok ${n} z 2`,
    code: 'Kod QR',
    allowCamera: 'Zezwól na użycie aparatu. Za chwilę zeskanujesz nim kod.',
    preparing: 'Przygotowujemy twój kod…',
    showInvitation: 'Niech znajomy zeskanuje ten kod aparatem w swoim telefonie.',
    waiting: 'Czekamy na znajomego…',
    scan: 'Skanuj jego kod',
    scanReply: 'Teraz znajomy też ma kod. Skieruj aparat na jego ekran.',
    showAgain: 'Pokaż mój kod',
    showReply: 'Pokaż ten kod znajomemu, aby zeskanował go w swojej grze.',
    keepOpen: 'Nie zamykaj tej strony. Gra zacznie się sama.',
    connecting: 'Łączymy was…',
    notFound: 'Telefony nie mogą się znaleźć. Połączcie oba z tą samą siecią Wi-Fi albo jeden z hotspotem drugiego i spróbujcie ponownie.',
    tryAgain: 'Spróbuj ponownie',
    interrupted: 'Brak połączenia ze znajomym. Próbujemy je odzyskać…',
  },

  extras: { on: 'Mikstury i aury: włączone', off: 'Mikstury i aury: wyłączone' },

  sound: { all: 'Dźwięk: włączony', effects: 'Dźwięk: tylko efekty', off: 'Dźwięk: wyłączony' },

  errors: {
    unknown: 'Coś poszło nie tak. Odśwież stronę, aby zacząć od nowa.',
    loading: 'Nie udało się wczytać gry. Sprawdź połączenie z internetem i odśwież stronę.',
    unsupported: 'Ta przeglądarka nie połączy cię ze znajomym. Otwórz grę w Chrome albo Safari.',
    cameraBlocked: 'Gra nie może używać aparatu. Zezwól na to w ustawieniach przeglądarki albo poproś znajomego o zaproszenie.',
    noCamera: 'Nie znaleziono aparatu. Poproś znajomego o zaproszenie.',
    cameraBusy: 'Aparat się nie uruchamia. Zamknij inne aplikacje, które go używają, i spróbuj ponownie.',
    otherCode: 'Ten kod nie pochodzi z tej gry.',
    oldReply: 'To odpowiedź na starszy kod. Niech znajomy jeszcze raz zeskanuje twój.',
    damaged: 'Ten kod jest niepełny. Zeskanuj go jeszcze raz.',
    version: 'Przeciwnik ma inną wersję gry. Odświeżcie obie strony.',
    changed: 'Przeciwnik zmienił swój wybór po zatwierdzeniu.',
    fighter: 'Przeciwnik wybrał nieznaną postać.',
    plan: 'Przeciwnik przysłał plan niezgodny z zasadami.',
    disagree: 'Obie gry przestały się ze sobą zgadzać. Zacznijcie od nowa.',
  },

  fighters,
  commands: { forward: 'Naprzód', back: 'W tył', potion: 'Mikstura' },
  potions,
  auras: {
    fury: { name: 'Aura furii', short: 'furia', effect: ({ damage }, who) => `${does(who, 'Zadajesz', 'zadaje')} każdym ciosem o ${damages(damage)} więcej.` },
    stone: { name: 'Aura kamienia', short: 'kamień', effect: ({ armor }, who) => `${does(who, 'Otrzymujesz', 'otrzymuje')} od każdego ciosu o ${damages(armor)} mniej.` },
    vigor: { name: 'Aura wigoru', short: 'wigor', effect: ({ energy }, who) => `${does(who, 'Dostajesz', 'dostaje')} ${count(energy, 'dodatkowy punkt', 'dodatkowe punkty', 'dodatkowych punktów')} energii.` },
  },

  hp: (n) => `${n} PŻ`,
  resource: (n, resource) => `${n} ${resource === 'mana' ? 'many' : 'energii'}`,
  resourceOf: (n, max, resource) => `${resource === 'mana' ? 'Mana' : 'Energia'}: ${n} z ${max}`,
  free: 'za darmo',
  slots,

  describe(command) {
    const parts = [];
    if (command.kind === 'move') {
      parts.push(command.step > 0 ? 'Krok w stronę przeciwnika.' : 'Krok w tył, dalej od przeciwnika.');
    }
    if (command.kind === 'dodge') parts.push(`Odskakujesz o ${tiles(-command.step)} i unikasz każdego ataku.`);
    if (command.kind === 'block') {
      parts.push(command.reduction === 1 ? 'Zatrzymuje wszystkie obrażenia.' : `Zatrzymuje ${command.reduction * 100}% obrażeń.`);
    }
    if (command.kind === 'attack') {
      if (command.step) parts.push(`Doskakujesz o najwyżej ${tiles(command.step)} i uderzasz.`);
      parts.push(`${damages(command.damage)}.`);
      if (command.minRange) parts.push(`Zasięg ${command.minRange}–${command.range}, nie działa z bliska.`);
      else parts.push(`Zasięg ${command.range}.`);
      if (command.poison) parts.push(`Trucizna: po 1 obrażeniu przez ${slots(command.poison)}.`);
      if (command.pierce) parts.push('Ignoruje blok.');
      if (command.quick) parts.push('Nie da się przed tym odsunąć.');
      if (command.push > 0) parts.push(`Odpycha o ${tiles(command.push)}.`);
      if (command.push < 0) parts.push(`Przyciąga o ${tiles(-command.push)}.`);
    }
    if (command.slots > 1) parts.push(`Zajmuje ${slots(command.slots)}.`);
    return parts.join(' ');
  },

  select: {
    title: 'Wybierz postać',
    name: 'Nazwa gracza',
    optional: 'opcjonalnie',
    fighters: 'Postacie',
    difficulty: 'Trudność',
    levels: { easy: 'Łatwa', normal: 'Normalna' },
    about: (id) => `${fighters[id].title}. Domowa arena: ${fighters[id].arena}.`,
    confirm: (id) => `Walcz jako ${fighters[id].name}`,
    preparing: 'Przygotowujemy arenę…',
    waiting: 'Czekamy na wybór przeciwnika…',
    friendIsReady: 'Przeciwnik już wybrał.',
  },

  drawing: {
    nothing: 'Nic',
    hint: 'Mikstura, aura czy nic? Dotknij areny, aby przyspieszyć.',
  },

  plan: {
    fill: (n, computer) => `Zaplanuj ${slots(n)}. ${computer ? 'Komputer' : 'Przeciwnik'} nie widzi twojego planu.`,
    suddenDeath: (damage) => `Nagła śmierć: po tej rundzie obie postacie stracą ${damage} PŻ.`,
    left: (n, max, resource) => `Pozostało ${resource === 'mana' ? 'many' : 'energii'}: ${n} z ${max}`,
    distance: (who, n) => (n === 1 ? 'Stoicie tuż obok siebie.' : `${opponent(who)} stoi ${tiles(n)} od ciebie.`),
    slot: (n, name) => `Ruch ${n}: ${name}`,
    remove: 'Usuń',
    ready: 'Gotowe',
    clear: 'Wyczyść',
    locked: 'Plan zatwierdzony.',
    lockedWaiting: 'Plan zatwierdzony. Czekamy na przeciwnika…',
    friendIsReady: 'Przeciwnik jest gotowy.',
    refusals: {
      energy: (resource) => `Masz na to za mało ${resource === 'mana' ? 'many' : 'energii'}. Naprzód przywraca 1.`,
      slots: () => 'W tej rundzie nie ma już na to miejsca.',
      potion: () => 'Masz tylko jedną miksturę.',
    },
  },

  story: {
    you: (name) => `${name} (ty)`,
    round: (n) => `Runda ${n}`,
    poisoned: (n) => `Zatrucie: jeszcze ${slots(n)}`,
    windup: (who) => does(who, 'Szykujesz potężny cios', 'szykuje potężny cios'),
    drink: (who, potion) => does(who, `Pijesz ${DRINKS[potion]}`, `pije ${DRINKS[potion]}`),
    clash: 'Odbijacie się od siebie',
    poison: (who, damage) => does(who, `Tracisz ${damage} PŻ przez truciznę`, `traci ${damage} PŻ przez truciznę`),
    strike(who, command, result, damage) {
      const name = CASES[who.character].uses[command];
      const outcome = {
        hit: damages(damage), miss: 'pudło', dodged: 'unik', blocked: damage ? `blok, ale przechodzi ${damages(damage)}` : 'blok',
      }[result];
      return does(who, `Używasz ${name}: ${outcome}`, `używa ${name}: ${outcome}`);
    },
    nothing: 'Obie postacie szukają lepszej pozycji',
    suddenDeath: (damage) => `Nagła śmierć: obie postacie tracą ${damage} PŻ`,
  },

  shouts: { you: 'TY', miss: 'PUDŁO', dodge: 'UNIK', block: 'BLOK', rage: 'SZAŁ', stone: 'KAMIEŃ' },

  result: {
    draw: 'Remis',
    drawText: 'Obie postacie padają jednocześnie.',
    win: 'Wygrywasz!',
    // Names cannot be put into the right case, but "gracza Anna" works for all of them.
    winText: (mine, theirs, round) => `${CASES[mine.character].your} ${fighters[mine.character].name} pokonuje ${theirs.name ? `gracza ${theirs.name}` : CASES[theirs.character].whom} w rundzie ${round}.`,
    lose: 'Przegrywasz',
    loseText: (mine, theirs, round) => `${opponent(theirs)} pokonuje ${CASES[mine.character].yours} ${CASES[mine.character].whom} w rundzie ${round}.`,
    again: 'Zagraj ponownie',
  },

  help: {
    close: 'Zamknij',
    steps: ({ slots: n }) => [
      `W każdej rundzie ty i twój przeciwnik planujecie w tajemnicy po ${slots(n)}.`,
      'Gdy obie strony są gotowe, plany rozgrywają się jednocześnie, ruch po ruchu.',
      'Aby wygrać, zbij punkty życia (PŻ) przeciwnika do 0. Jeśli padniecie jednocześnie, jest remis.',
    ],
    tipsTitle: 'Warto wiedzieć',
    tips: ({ energyPerRound, suddenDeathRound }) => [
      'W każdym ruchu postacie najpierw się przemieszczają, a potem uderzają. Cofnij się w porę, a miecz przetnie tylko powietrze.',
      `Ataki i bloki kosztują energię (u Maga manę). Naprzód przywraca 1, a każda nowa runda ${energyPerRound}.`,
      'Blok i Odskok chronią cię tylko w tym ruchu, w którym ich użyjesz.',
      'Jeśli obie postacie wejdą na to samo pole, odbiją się od siebie.',
      `Od rundy ${suddenDeathRound} nagła śmierć rani obie postacie po każdej rundzie, za każdym razem trochę mocniej.`,
    ],
    drawTitle: 'Losowanie',
    draw: 'Przed każdą rundą ty i twój przeciwnik losujecie osobno: miksturę, aurę albo nic.',
    potionsTitle: 'Mikstury',
    potions: 'Wypicie mikstury zajmuje jeden ruch. Masz ją, dopóki jej nie wypijesz albo nie wylosujesz innej.',
    aurasTitle: 'Aury',
    auras: 'Aura sprawia, że twoja postać świeci. Działa sama, tylko na ciebie i tylko w tej rundzie.',
    extras: 'Mikstury i aury możesz wyłączyć w menu głównym. W walce ze znajomym liczy się ustawienie osoby, która zaprasza.',
    fightersTitle: 'Postacie',
  },
};
