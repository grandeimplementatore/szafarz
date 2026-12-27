/** Teksty obrzędów Komunii chorych (rytuał). Zmieniane razem z kodem, nie są w bazie. */

export type RiteSpeaker = 'minister' | 'all' | 'patient' | 'communicants';

export interface RiteBlock {
  /** line – słowa do odczytania, rubric – wskazanie, alternative – „Albo:”, reference – sigla. */
  type: 'line' | 'rubric' | 'alternative' | 'reference';
  speaker?: RiteSpeaker;
  text: string;
}

export interface RiteStep {
  section: string;
  title: string;
  blocks: RiteBlock[];
}

export interface Rite {
  id: string;
  label: string;
  shortLabel: string;
  title: string;
  intro: string;
  steps: RiteStep[];
}

export const RITES: readonly Rite[] = [
  {
    id: 'zwykly',
    label: 'Zwykły obrzęd',
    shortLabel: 'Zwykły',
    title: 'Zwykły obrzęd Komunii Chorych udzielanej przez nadzwyczajnego szafarza',
    intro: '',
    steps: [
      {
        section: 'Obrzędy wstępne',
        title: 'Pozdrowienie',
        blocks: [
          {
            type: 'line',
            speaker: 'minister',
            text: 'Pokój temu domowi i wszystkim jego mieszkańcom.',
          },
          {
            type: 'alternative',
            text: 'Albo:',
          },
          {
            type: 'line',
            speaker: 'minister',
            text: 'Niech będzie pochwalony Jezus Chrystus.',
          },
          {
            type: 'line',
            speaker: 'all',
            text: 'Na wieki wieków. Amen.',
          },
        ],
      },
      {
        section: 'Obrzędy wstępne',
        title: 'Adoracja',
        blocks: [
          {
            type: 'rubric',
            text: 'Następnie szafarz składa Najświętszy Sakrament na stole i adoruje Go razem z obecnymi w ciszy albo odmawiając odpowiednią modlitwę, np.:',
          },
          {
            type: 'line',
            text: 'O święta Uczto, na której przyjmujemy Chrystusa, odnawiamy pamięć Jego męki, duszę napełniamy łaską i otrzymujemy zadatek przyszłej chwały.',
          },
          {
            type: 'alternative',
            text: 'Albo:',
          },
          {
            type: 'line',
            text: 'Wielbię Ciebie w każdym momencie, o żywy Chlebie nasz, w tym Sakramencie.',
          },
          {
            type: 'rubric',
            text: 'Można zaśpiewać zwrotkę pieśni eucharystycznej.',
          },
        ],
      },
      {
        section: 'Obrzędy wstępne',
        title: 'Akt pokuty',
        blocks: [
          {
            type: 'rubric',
            text: 'Szafarz wzywa chorego i obecnych do wzbudzenia żalu za grzechy:',
          },
          {
            type: 'line',
            speaker: 'minister',
            text: 'Uznajmy przed Bogiem, że jesteśmy grzeszni, abyśmy mogli godnie uczestniczyć w obrzędzie Komunii św.',
          },
          {
            type: 'rubric',
            text: 'Następuje krótkie milczenie.',
          },
          {
            type: 'rubric',
            text: 'Wszyscy razem odmawiają spowiedź powszechną:',
          },
          {
            type: 'line',
            speaker: 'all',
            text: 'Spowiadam się Bogu wszechmogącemu i wam, bracia i siostry, że bardzo zgrzeszyłem myślą, mową, uczynkiem i zaniedbaniem; moja wina, moja wina, moja bardzo wielka wina. Przeto błagam Najświętszą Maryję, zawsze Dziewicę, wszystkich Aniołów i Świętych, i was, bracia i siostry, o modlitwę za mnie do Pana, Boga naszego.',
          },
          {
            type: 'alternative',
            text: 'Albo:',
          },
          {
            type: 'line',
            speaker: 'minister',
            text: 'Zmiłuj się nad nami, Panie.',
          },
          {
            type: 'line',
            speaker: 'all',
            text: 'Bo zgrzeszyliśmy przeciw Tobie.',
          },
          {
            type: 'line',
            speaker: 'minister',
            text: 'Okaż nam, Panie, miłosierdzie swoje.',
          },
          {
            type: 'line',
            speaker: 'all',
            text: 'I daj nam swoje zbawienie.',
          },
          {
            type: 'alternative',
            text: 'Albo:',
          },
          {
            type: 'rubric',
            text: 'Szafarz lub ktoś inny z obecnych wypowiada następujące lub podobne wezwania:',
          },
          {
            type: 'line',
            speaker: 'minister',
            text: 'Panie, który przez tajemnicę swojej śmierci i zmartwychwstania dokonałeś naszego zbawienia, zmiłuj się nad nami.',
          },
          {
            type: 'line',
            speaker: 'all',
            text: 'Zmiłuj się nad nami.',
          },
          {
            type: 'line',
            speaker: 'minister',
            text: 'Chryste, który przez nasze cierpienia odnawiasz cudowne dzieła swojej męki, zmiłuj się nad nami.',
          },
          {
            type: 'line',
            speaker: 'all',
            text: 'Zmiłuj się nad nami.',
          },
          {
            type: 'line',
            speaker: 'minister',
            text: 'Panie, który przez przyjęcie Twojego Ciała czynisz nas uczestnikami swojej ofiary paschalnej, zmiłuj się nad nami.',
          },
          {
            type: 'line',
            speaker: 'all',
            text: 'Zmiłuj się nad nami.',
          },
          {
            type: 'rubric',
            text: 'Szafarz kończy:',
          },
          {
            type: 'line',
            speaker: 'minister',
            text: 'Niech się zmiłuje nad nami Bóg wszechmogący i odpuściwszy nam grzechy, doprowadzi nas do życia wiecznego.',
          },
          {
            type: 'line',
            speaker: 'all',
            text: 'Amen.',
          },
        ],
      },
      {
        section: 'Czytanie Słowa Bożego',
        title: 'Czytanie Słowa Bożego',
        blocks: [
          {
            type: 'rubric',
            text: 'Następnie, zależnie od okoliczności, ktoś z obecnych lub sam szafarz może odczytać tekst Pisma św., np.:',
          },
          {
            type: 'reference',
            text: 'J 6,54-55:',
          },
          {
            type: 'line',
            text: 'Kto spożywa moje Ciało i pije moją Krew, ma życie wieczne, a Ja go wskrzeszę w dniu ostatecznym. Ciało moje jest prawdziwym pokarmem, a Krew moja jest prawdziwym napojem. Kto spożywa moje Ciało i Krew moją pije, trwa we Mnie, a Ja w nim. Jak Mnie posłał żyjący Ojciec, a Ja żyję przez Ojca, tak i ten, kto Mnie spożywa, będzie żył przeze Mnie. To jest chleb, który z nieba zstąpił - nie jest on taki, jak ten, który jedli wasi przodkowie, a poumierali. Kto spożywa ten chleb, będzie żył na wieki.',
          },
          {
            type: 'reference',
            text: 'J 14,6:',
          },
          {
            type: 'line',
            text: 'Ja jestem drogą i prawdą, i życiem. Nikt nie przychodzi do Ojca inaczej, jak tylko przeze Mnie.',
          },
          {
            type: 'reference',
            text: 'J 14,23:',
          },
          {
            type: 'line',
            text: 'Jeżeli Mnie kto miłuje, będzie zachowywał moją naukę, a Ojciec mój umiłuje go i przyjdziemy do niego i będziemy u niego przebywać.',
          },
          {
            type: 'reference',
            text: 'J 15,4:',
          },
          {
            type: 'line',
            text: 'Wy trwajcie we Mnie, a Ja będę trwał w was. Podobnie jak latorośl nie może przynosić owocu sama z siebie, jeśli nie trwa w winnym krzewie, tak samo i wy, jeżeli we Mnie trwać nie będziecie.',
          },
          {
            type: 'reference',
            text: '1 Kor 11,26:',
          },
          {
            type: 'line',
            text: 'Ilekroć spożywacie ten chleb albo pijecie kielich, śmierć Pańską głosicie, aż przyjdzie.',
          },
        ],
      },
      {
        section: 'Modlitwa Pańska',
        title: 'Modlitwa Pańska',
        blocks: [
          {
            type: 'rubric',
            text: 'Szafarz zachęca do Modlitwy Pańskiej tymi lub podobnymi słowami:',
          },
          {
            type: 'line',
            speaker: 'minister',
            text: 'Módlmy się wspólnie do Boga, jak nas nauczył nasz Zbawiciel, Jezus Chrystus.',
          },
          {
            type: 'rubric',
            text: 'Wszyscy odmawiają:',
          },
          {
            type: 'line',
            speaker: 'all',
            text: 'Ojcze nasz, któryś jest w niebie, święć się imię Twoje, przyjdź królestwo Twoje, bądź wola Twoja jako w niebie, tak i na ziemi. Chleba naszego powszedniego daj nam dzisiaj, i odpuść nam nasze winy, jako i my odpuszczamy naszym winowajcom. I nie wódź nas na pokuszenie, ale nas zbaw ode złego.',
          },
        ],
      },
      {
        section: 'Komunia Święta',
        title: 'Komunia Święta',
        blocks: [
          {
            type: 'rubric',
            text: 'Szafarz ukazuje Najświętszy Sakrament i mówi:',
          },
          {
            type: 'line',
            speaker: 'minister',
            text: 'Oto Baranek Boży, który gładzi grzechy świata. Błogosławieni, którzy zostali wezwani na Jego ucztę.',
          },
          {
            type: 'rubric',
            text: 'Chory i inni mający przyjąć Komunię św. mówią:',
          },
          {
            type: 'line',
            speaker: 'communicants',
            text: 'Panie, nie jestem godzien, abyś przyszedł do mnie, ale powiedz tylko słowo, a będzie uzdrowiona dusza moja.',
          },
          {
            type: 'rubric',
            text: 'Szafarz podchodzi do chorego i ukazując mu Najświętszy Sakrament mówi:',
          },
          {
            type: 'line',
            speaker: 'minister',
            text: 'Ciało Chrystusa.',
          },
          {
            type: 'line',
            speaker: 'patient',
            text: 'Amen.',
          },
          {
            type: 'rubric',
            text: 'Następnie przyjmuje Komunię św.',
          },
          {
            type: 'rubric',
            text: 'Obecni, którzy pragną przyjąć Komunię św., przyjmują Najświętszy Sakrament w zwykły sposób.',
          },
        ],
      },
      {
        section: 'Zakończenie obrzędu',
        title: 'Zakończenie obrzędu',
        blocks: [
          {
            type: 'rubric',
            text: 'Po rozdzieleniu Komunii św. szafarz oczyszcza naczynie i umywa palce. Stosownie do okoliczności można przez chwilę zachować święte milczenie.',
          },
          {
            type: 'rubric',
            text: 'Następnie szafarz odmawia modlitwę końcową:',
          },
          {
            type: 'line',
            speaker: 'minister',
            text: 'Módlmy się.',
          },
          {
            type: 'line',
            speaker: 'minister',
            text: 'Panie, Ojcze Święty, wszechmogący, wieczny Boże, z ufności Cię prosimy, aby Najświętsze Ciało Twojego Syna, Jezusa Chrystusa, które przyjął nasz brat (przyjęła nasza siostra), było trwałą pomocą dla jego (jej) duszy i ciała. Przez Chrystusa, Pana naszego.',
          },
          {
            type: 'line',
            speaker: 'all',
            text: 'Amen.',
          },
          {
            type: 'alternative',
            text: 'Albo:',
          },
          {
            type: 'line',
            speaker: 'minister',
            text: 'Boże, nasz Ojcze, przez paschalne misterium swojego Syna dokonałeś naszego odkupienia, dlatego w sakramentalnych znakach głosimy śmierć i zmartwychwstanie Chrystusa, spraw, abyśmy stale doznawali wzrostu Twojej łaski. Przez Chrystusa, Pana naszego.',
          },
          {
            type: 'line',
            speaker: 'all',
            text: 'Amen.',
          },
          {
            type: 'alternative',
            text: 'Albo:',
          },
          {
            type: 'line',
            speaker: 'minister',
            text: 'Boże, Ty pozwalasz nam spożywać jeden chleb eucharystyczny i pić z jednego kielicha, prosimy Cię, daj nam prowadzić takie życie, abyśmy zjednoczeni w Chrystusie, z radością przyczyniali się do zbawienia świata. Przez Chrystusa, Pana naszego.',
          },
          {
            type: 'line',
            speaker: 'all',
            text: 'Amen.',
          },
          {
            type: 'alternative',
            text: 'Albo:',
          },
          {
            type: 'line',
            speaker: 'minister',
            text: 'Posileni świętym darem, dzięki Ci składamy, dobry Ojcze, i błagamy, aby moc Ducha Świętego, której nam udzieliłeś w Eucharystii, trwała w nas i przemieniała nasze życie. Przez Chrystusa, Pana naszego.',
          },
          {
            type: 'line',
            speaker: 'all',
            text: 'Amen.',
          },
        ],
      },
      {
        section: 'Błogosławieństwo',
        title: 'Błogosławieństwo',
        blocks: [
          {
            type: 'rubric',
            text: 'Szafarz wzywając błogosławieństwa Bożego i czyniąc znak krzyża na sobie mówi:',
          },
          {
            type: 'line',
            speaker: 'minister',
            text: 'Niech Bóg nas błogosławi, broni od wszelkiego zła i doprowadzi do życia wiecznego',
          },
          {
            type: 'line',
            speaker: 'all',
            text: 'Amen.',
          },
          {
            type: 'alternative',
            text: 'Albo:',
          },
          {
            type: 'line',
            speaker: 'minister',
            text: 'Niech nas błogosławi i strzeże Bóg wszechmogący i miłosierny, Ojciec i Syn, + i Duch Święty.',
          },
          {
            type: 'line',
            speaker: 'all',
            text: 'Amen.',
          },
        ],
      },
    ],
  },
  {
    id: 'skrocony',
    label: 'Skrócony obrzęd',
    shortLabel: 'Skrócony',
    title: 'Skrócony obrzęd Komunii Chorych udzielanej przez nadzwyczajnego szafarza',
    intro:
      'Obrzęd skrócony stosuje się wtedy, gdy trzeba udzielić Komunii św. wielu chorym, znajdującym się w różnych pokojach tego samego domu, : np. tego samego szpitala. Można włączyć pewne elementy obrzędu zwyczajnego.',
    steps: [
      {
        section: '',
        title: 'Antyfona',
        blocks: [
          {
            type: 'rubric',
            text: 'Obrzęd można rozpocząć w kościele, w kaplicy albo w pierwszym pomieszczeniu odmówieniem przez szafarza antyfony:',
          },
          {
            type: 'line',
            speaker: 'minister',
            text: 'O święta Uczto,na której przyjmujemy Chrystusa, odnawiamy pamięć Jego męki, duszę napełniamy łaską i otrzymujemy zadatek przyszłej chwały.',
          },
        ],
      },
      {
        section: '',
        title: 'Komunia Święta',
        blocks: [
          {
            type: 'rubric',
            text: 'Następnie szafarz udaje się do chorych, o ile to możliwe, w towarzystwie jakiejś osoby ze świecą. Szafarz mówi, albo raz do wszystkich chorych, którzy są w jednym pokoju, albo do każdego przyjmującego Komunię św.:',
          },
          {
            type: 'line',
            speaker: 'minister',
            text: 'Oto Baranek Boży, który gładzi grzechy świata.\nBłogosławieni, którzy zostali wezwani na Jego ucztę.',
          },
          {
            type: 'rubric',
            text: 'Przyjmujący Komunię św. mówią:',
          },
          {
            type: 'line',
            speaker: 'communicants',
            text: 'Panie, nie jestem godzien, abyś przyszedł do mnie, ale powiedz tylko słowo, a będzie uzdrowiona dusza moja.',
          },
          {
            type: 'rubric',
            text: 'Chorzy przyjmują Komunię św. w zwykły sposób.',
          },
        ],
      },
      {
        section: '',
        title: 'Modlitwa końcowa',
        blocks: [
          {
            type: 'rubric',
            text: 'Końcową modlitwę można odmówić w kościele, w kaplicy albo w ostatnim pomieszczeniu.',
          },
        ],
      },
    ],
  },
  {
    id: 'wiatyk',
    label: 'Wiatyk',
    shortLabel: 'Wiatyk',
    title: 'Wiatyk udzielany przez nadzwyczajnego szafarza',
    intro: '',
    steps: [
      {
        section: 'Obrzędy wstępne',
        title: 'Pozdrowienie',
        blocks: [
          {
            type: 'line',
            speaker: 'minister',
            text: 'Niech będzie pochwalony Jezus Chrystus.',
          },
          {
            type: 'line',
            speaker: 'all',
            text: 'Na wieki wieków. Amen.',
          },
        ],
      },
      {
        section: 'Obrzędy wstępne',
        title: 'Adoracja',
        blocks: [
          {
            type: 'rubric',
            text: 'Następnie szafarz składa Najświętszy Sakrament na stole i adoruje Go razem z obecnymi w ciszy albo odmawiając odpowiednią modlitwę, np.:',
          },
          {
            type: 'line',
            text: 'O święta Uczto,\nna której przyjmujemy Chrystusa,\nodnawiamy pamięć Jego męki,\nduszę napełniamy łaską\ni otrzymujemy zadatek przyszłej chwały.',
          },
          {
            type: 'alternative',
            text: 'Albo:',
          },
          {
            type: 'line',
            text: 'Wielbię Ciebie w każdym momencie,\no żywy Chlebie nasz, w tym Sakramencie.',
          },
          {
            type: 'rubric',
            text: 'Można zaśpiewać zwrotkę pieśni eucharystycznej.',
          },
        ],
      },
      {
        section: 'Obrzędy wstępne',
        title: 'Pouczenie',
        blocks: [
          {
            type: 'rubric',
            text: 'Szafarz zwraca się do obecnych z następującym pouczeniem. Może je lepiej dostosować do sytuacji chorego.',
          },
          {
            type: 'line',
            speaker: 'minister',
            text: 'Drodzy bracia i siostry, nasz Zbawiciel Jezus Chrystus, zanim odszedł z tego świata do Ojca, zostawił nam Sakrament swojego Ciała i Krwi. W godzinie naszego przejścia z tego życia do Boga otrzymujemy Ciało i Krew Chrystusa jako pokarm na drogą i zadatek zmartwychwstania. Zjednoczeni w miłości z naszym bratem (naszą siostrą), módlmy się za niego (nią).',
          },
          {
            type: 'rubric',
            text: 'Wszyscy przez chwilę modlą się w ciszy.',
          },
        ],
      },
      {
        section: 'Obrzędy wstępne',
        title: 'Akt pokuty',
        blocks: [
          {
            type: 'rubric',
            text: 'Szafarz wzywa chorego i obecnych do wzbudzenia żalu za grzechy:',
          },
          {
            type: 'line',
            speaker: 'minister',
            text: 'Uznajmy, że jesteśmy grzeszni, abyśmy mogli godnie uczestniczyć w obrzędach Komunii św.',
          },
          {
            type: 'rubric',
            text: 'Następuje krótkie milczenie. Wszyscy razem odmawiają spowiedź powszechną:',
          },
          {
            type: 'line',
            speaker: 'all',
            text: 'Spowiadam się Bogu wszechmogącemu i wam, bracia i siostry, że bardzo zgrzeszyłem myślą, mowa, uczynkiem i zaniedbaniem: moja wina, moja wina, moja bardzo wielka wina. Przeto błagam Najświętszą Maryję, zawsze Dziewicę, wszystkich Aniołów i Świętych, i was, bracia i siostry, o modlitwę za mnie do Pana, Boga naszego.',
          },
          {
            type: 'alternative',
            text: 'Albo:',
          },
          {
            type: 'line',
            speaker: 'minister',
            text: 'Zmiłuj się nad nami, Panie.',
          },
          {
            type: 'line',
            speaker: 'all',
            text: 'Bo zgrzeszyliśmy przeciw Tobie.',
          },
          {
            type: 'line',
            speaker: 'minister',
            text: 'Okaż nam, Panie, miłosierdzie swoje.',
          },
          {
            type: 'line',
            speaker: 'all',
            text: 'I daj nam swoje zbawienie.',
          },
        ],
      },
      {
        section: 'Czytanie Słowa Bożego',
        title: 'Czytanie Słowa Bożego',
        blocks: [
          {
            type: 'rubric',
            text: 'Następnie, zależnie od okoliczności, ktoś z obecnych lub sam szafarz może odczytać odpowiedni tekst Pisma św.',
          },
        ],
      },
      {
        section: 'Odnowienie chrzcielnego wyznania wiary',
        title: 'Odnowienie chrzcielnego wyznania wiary',
        blocks: [
          {
            type: 'rubric',
            text: 'Wypada, aby chory, zanim przyjmie Wiatyk, odnowił chrzcielne wyznanie wiary. Szafarz powinien je poprzedzić krótkim wprowadzeniem, np.:',
          },
          {
            type: 'line',
            speaker: 'minister',
            text: 'Bracie (Siostro), w ważnych chwilach naszego życia odnawiamy wiarę, która nas łączy z Bogiem od naszego chrztu. Aby, wyznać wiarę, odpowiadaj na moje pytania.',
          },
          {
            type: 'line',
            speaker: 'minister',
            text: 'Czy wierzysz w Boga Ojca wszechmogącego, Stworzyciela nieba i ziemi?',
          },
          {
            type: 'line',
            speaker: 'patient',
            text: 'Wierzę.',
          },
          {
            type: 'line',
            speaker: 'minister',
            text: 'Czy wierzysz w Jezusa Chrystusa, Jego Syna, Pana naszego, narodzonego z Maryi Dziewicy, umęczonego i pogrzebanego, który powstał z martwych i zasiada po prawicy Ojca?',
          },
          {
            type: 'line',
            speaker: 'patient',
            text: 'Wierzę.',
          },
          {
            type: 'line',
            speaker: 'minister',
            text: 'Czy wierzysz w Ducha Świętego, święty Kościół powszechny, Świętych obcowanie, grzechów odpuszczenie, zmartwychwstanie ciała i życie wieczne?',
          },
          {
            type: 'line',
            speaker: 'patient',
            text: 'Wierzę.',
          },
        ],
      },
      {
        section: 'Litania za chorego',
        title: 'Litania za chorego',
        blocks: [
          {
            type: 'rubric',
            text: 'Jeżeli stan chorego na to pozwala, odmawia się krótką litanię. Na wezwania odpowiada chory w miarę swoich sił oraz obecni. Można się posłużyć podanymi wezwaniami lub podobnymi.',
          },
          {
            type: 'line',
            speaker: 'minister',
            text: 'Zjednoczeni we wspólnocie Kościoła wzywajmy Jezusa Chrystusa i wołajmy do Niego: Chryste, wysłuchaj nas.',
          },
          {
            type: 'line',
            speaker: 'all',
            text: 'Chryste, wysłuchaj nas.',
          },
          {
            type: 'line',
            speaker: 'minister',
            text: 'Panie Jezu, Ty umiłowałeś nas do końca i wydałeś się na śmierć, aby dać nam życię, błagamy Cię za naszego brata (naszą siostrę).',
          },
          {
            type: 'line',
            speaker: 'all',
            text: 'Chryste, wysłuchaj nas.',
          },
          {
            type: 'line',
            speaker: 'minister',
            text: 'Panie, Ty powiedziałeś: „Kto spożywa moje ciało i pije moją krew, ma życie wieczne", błagamy Cię za naszego brata (naszą siostrę).',
          },
          {
            type: 'line',
            speaker: 'all',
            text: 'Chryste, wysłuchaj nas.',
          },
          {
            type: 'line',
            speaker: 'minister',
            text: 'Panie, Ty zapraszasz nas na ucztę w niebie, na której nie będzie już więcej ani bólu, ani żałoby, ani smutku, ani rozłąki, błagamy Cię za naszego brata (naszą siostrę).',
          },
          {
            type: 'line',
            speaker: 'all',
            text: 'Chryste, wysłuchaj nas.',
          },
        ],
      },
      {
        section: 'Modlitwa Pańska',
        title: 'Modlitwa Pańska',
        blocks: [
          {
            type: 'rubric',
            text: 'Szafarz wprowadza do Modlitwy Pańskiej tymi lub podobnymi słowami:',
          },
          {
            type: 'line',
            speaker: 'minister',
            text: 'Módlmy się wspólnie do Boga, jak nas nauczył nasz Zbawiciel, Jezus Chrystus.',
          },
          {
            type: 'rubric',
            text: 'Wszyscy razem mówią:',
          },
          {
            type: 'line',
            speaker: 'all',
            text: 'Ojcze nasz, któryś jest w niebie, święć się imię Twoje, przyjdź królestwo Twoje, bądź wola Twoja jako w niebie, tak i na ziemi. Chleba naszego powszedniego daj nam dzisiaj, i odpuść nam nasze winy, jako i my odpuszczamy naszym winowajcom. I nie wódź nas na pokuszenie, ale nas zbaw ode złego.',
          },
        ],
      },
      {
        section: 'Wiatyk',
        title: 'Wiatyk',
        blocks: [
          {
            type: 'rubric',
            text: 'Szafarz ukazuje Najświętszy Sakrament i mówi:',
          },
          {
            type: 'line',
            speaker: 'minister',
            text: 'Oto Baranek Boży, który gładzi grzechy świata. Błogosławieni, którzy zostali wezwani na Jego ucztę.',
          },
          {
            type: 'rubric',
            text: 'Chory, jeśli może, i inni mający przyjąć Komunię św. mówią:',
          },
          {
            type: 'line',
            speaker: 'communicants',
            text: 'Panie, nie jestem godzien, abyś przyszedł do mnie, ale powiedz tylko słowo, a będzie uzdrowiona dusza moja.',
          },
          {
            type: 'rubric',
            text: 'Szafarz podchodzi do chorego i ukazując mu Najświętszy Sakrament mówi:',
          },
          {
            type: 'line',
            speaker: 'minister',
            text: 'Ciało Chrystusa.',
          },
          {
            type: 'line',
            speaker: 'patient',
            text: 'Amen.',
          },
          {
            type: 'rubric',
            text: 'Natychmiast szafarz dodaje:',
          },
          {
            type: 'line',
            speaker: 'minister',
            text: 'Niech Chrystus cię strzeże i zaprowadzi do życia wiecznego.',
          },
          {
            type: 'line',
            speaker: 'patient',
            text: 'Amen.',
          },
          {
            type: 'rubric',
            text: 'Obecni, którzy pragną przyjąć Komunię św., przyjmują Najświętszy Sakrament w zwykły sposób.',
          },
          {
            type: 'rubric',
            text: 'Po rozdzieleniu Komunii św. szafarz dokonuje puryfikacji. Stosownie do okoliczności można przez chwilę zachować święte milczenie.',
          },
        ],
      },
      {
        section: 'Zakończenie obrzędu',
        title: 'Zakończenie obrzędu',
        blocks: [
          {
            type: 'rubric',
            text: 'Szafarz odmawia końcową modlitwę:',
          },
          {
            type: 'line',
            speaker: 'minister',
            text: 'Módlmy się.',
          },
          {
            type: 'line',
            speaker: 'minister',
            text: 'Boże, Twój Syn jest dla nas drogą, prawdą i życiem, wejrzyj litościwie na swojego sługę N, który (swoją służebnicę N, która) ufa Twoim obietnicom, i spraw, aby pokrzepiony(a) Ciałem i Krwią Twojego Syna, w pokoju przeszedł (przeszła) do Twojego Królestwa. Przez Chrystusa, Pana naszego. Amen.',
          },
          {
            type: 'alternative',
            text: 'Albo:',
          },
          {
            type: 'line',
            speaker: 'minister',
            text: 'Boże, Ty dla swoich wiernych jesteś wiecznym zbawieniem, spraw, aby Twój sługa N. pokrzepiony (Twoja służebnica, pokrzepiona) Ciałem i Krwią Twojego Syna, przeszedł (przeszła) bezpiecznie do Królestwa światłości i życia. Przez Chrystusa, Pana naszego. Amen.',
          },
          {
            type: 'rubric',
            text: 'Szafarz mówi:',
          },
          {
            type: 'line',
            speaker: 'minister',
            text: 'Niech Bóg zawsze będzie z tobą, broni cię swoją mocą i zachowa w pokoju.',
          },
          {
            type: 'line',
            speaker: 'all',
            text: 'Amen.',
          },
          {
            type: 'rubric',
            text: 'Na końcu szafarz i obecni mogą przekazać choremu znak pokoju.',
          },
        ],
      },
    ],
  },
];
