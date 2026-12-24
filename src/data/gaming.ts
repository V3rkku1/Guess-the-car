import type { Category } from './cars';

// Gaming quiz. gaming = which generator fills the category (see gamingPool in questions.ts), 'mix' = all of them.
export const GAMING: Record<string, Category> = {
  GameMix: {code: 'GG', title: 'All gaming', gaming: 'mix', t2: [], t3: []},
  VideoGames: {code: 'DEV', title: 'Studios & years', gaming: 'games', t2: [], t3: []},
  Characters: {code: 'NPC', title: 'Game characters', gaming: 'characters', t2: [], t3: []},
  Skins: {code: 'CS2', title: 'CS2 skins', gaming: 'skins', t2: [], t3: []},
  GameTrivia: {code: 'XP', title: 'Gaming trivia',
  t1: [
    'What do you mine stone with in Minecraft?|A pickaxe|A drill|A hammer|A chisel',
    'Which Minecraft mob explodes next to you?|Creeper|Zombie|Skeleton|Spider',
    'How many players start in a full Fortnite battle royale match?|100|50|60|150',
    'How many players are in one Counter-Strike 2 Premier team?|5|4|6|10',
    'What does the bomb-planting side in Counter-Strike do?|Attacks|Defends|Rescues hostages|Guards a flag',
    'Which company makes the PlayStation?|Sony|Microsoft|Nintendo|Sega',
    'Which company makes the Xbox?|Microsoft|Sony|Nintendo|Valve',
    'Which company runs Steam?|Valve|Epic Games|Ubisoft|Electronic Arts',
    'Which animal is Sonic?|Hedgehog|Fox|Echidna|Porcupine',
    'What do you call a computer-controlled character in a game?|NPC|DLC|RPG|FPS',
    'What does FPS stand for as a game genre?|First-person shooter|Fast-paced strategy|Final player standing|Full power shooter',
    'What is the name of the city in Grand Theft Auto V?|Los Santos|Vice City|Liberty City|San Fierro'],
  t2: [
    'Which Counter-Strike map has “Long A” with its big double doors?|Dust II|Nuke|Vertigo|Train',
    'How much does an AWP cost in Counter-Strike 2?|$4,750|$2,700|$3,100|$5,200',
    'How much does an AK-47 cost in Counter-Strike 2?|$2,700|$2,900|$3,100|$2,050',
    'What is the maximum amount of money a player can hold in Counter-Strike 2 competitive?|$16,000|$10,000|$12,000|$20,000',
    'Which Minecraft dimension holds the Ender Dragon?|The End|The Nether|The Overworld|The Void',
    'What do you need to build a Nether portal frame?|Obsidian|Bedrock|Netherrack|End stone',
    'Which League of Legends trophy goes to the World Champions?|The Summoner’s Cup|The Aegis of Champions|The Nexus Cup|The Rift Trophy',
    'Which trophy goes to the winner of Dota 2’s The International?|The Aegis of Champions|The Summoner’s Cup|The Ancient Cup|The Roshan Trophy',
    'What does Roshan drop the first time he is killed in Dota 2?|Aegis of the Immortal|Black King Bar|Divine Rapier|Refresher Orb',
    'How many players are in one Rocket League Championship Series team on the pitch?|3|2|4|5',
    'How many players are in one League of Legends team?|5|4|6|3',
    'Which game made “The cake is a lie” famous?|Portal|Half-Life|BioShock|Fallout 3'],
  t3: [
    'What was the original Counter-Strike a mod of?|Half-Life|Quake|Unreal|Doom',
    'Which game was Dota originally a custom map for?|Warcraft III|StarCraft|Age of Empires II|World of Warcraft',
    'Which team won The International 2018 and 2019?|OG|Team Liquid|Team Secret|Evil Geniuses',
    'Which team won the CS:GO Major in Stockholm in 2021?|Natus Vincere|G2 Esports|FaZe Clan|Astralis',
    'Which team won four Counter-Strike Majors between 2017 and 2019?|Astralis|Fnatic|SK Gaming|Natus Vincere',
    'Which team won the CS:GO Major in Rio de Janeiro in 2022?|Outsiders|Heroic|ENCE|FURY',
    'Which Finnish team reached the final of the IEM Katowice Major 2019?|ENCE|HAVU|SJ Gaming|KOVA',
    'What is the real name of League of Legends star Faker?|Lee Sang-hyeok|Bae Jun-sik|Kim Hyuk-kyu|Lee Jae-wan',
    'What was the Nintendo Wii’s code name?|Revolution|Dolphin|Project Reality|Project Cafe',
    'What was the GameCube’s code name?|Dolphin|Revolution|Project Reality|Project Cafe',
    'What was Mario called in the original Donkey Kong arcade game?|Jumpman|Mr. Video Kid|Luigi|Plumber Man',
    'Which console was Sega’s last?|Dreamcast|Saturn|Mega Drive|Game Gear']},
};

// "Title|first release year|studio", most famous first in three groups: easy, medium, hard.
export const VIDEO_GAMES = [[
  'Minecraft|2011|Mojang', 'Grand Theft Auto V|2013|Rockstar North', 'Counter-Strike 2|2023|Valve', 'League of Legends|2009|Riot Games', 'Fortnite|2017|Epic Games',
  'Valorant|2020|Riot Games', 'Dota 2|2013|Valve', 'The Witcher 3: Wild Hunt|2015|CD Projekt Red', 'Cyberpunk 2077|2020|CD Projekt Red', 'Elden Ring|2022|FromSoftware',
  'The Elder Scrolls V: Skyrim|2011|Bethesda Game Studios', 'Overwatch|2016|Blizzard Entertainment', 'Rocket League|2015|Psyonix', 'Among Us|2018|Innersloth', 'The Last of Us|2013|Naughty Dog',
  'God of War Ragnarök|2022|Santa Monica Studio', 'Apex Legends|2019|Respawn Entertainment', 'World of Warcraft|2004|Blizzard Entertainment', 'Red Dead Redemption 2|2018|Rockstar Games', 'Clash of Clans|2012|Supercell',
  'Baldur’s Gate 3|2023|Larian Studios', 'Angry Birds|2009|Rovio Entertainment',
], [
  'Portal 2|2011|Valve', 'Half-Life 2|2004|Valve', 'Dark Souls|2011|FromSoftware', 'Bloodborne|2015|FromSoftware', 'Mass Effect 2|2010|BioWare', 'Halo: Combat Evolved|2001|Bungie',
  'Destiny 2|2017|Bungie', 'Uncharted 4: A Thief’s End|2016|Naughty Dog', 'Control|2019|Remedy Entertainment', 'Alan Wake 2|2023|Remedy Entertainment', 'Hades|2020|Supergiant Games', 'Hollow Knight|2017|Team Cherry',
  'Stardew Valley|2016|ConcernedApe', 'Terraria|2011|Re-Logic', 'Cities: Skylines|2015|Colossal Order', 'Clash Royale|2016|Supercell', 'Brawl Stars|2018|Supercell', 'Diablo III|2012|Blizzard Entertainment',
  'Fallout 4|2015|Bethesda Game Studios', 'Ghost of Tsushima|2020|Sucker Punch Productions', 'Horizon Zero Dawn|2017|Guerrilla Games', 'Dead by Daylight|2016|Behaviour Interactive', 'No Man’s Sky|2016|Hello Games',
  'BioShock|2007|Irrational Games', 'Titanfall 2|2016|Respawn Entertainment', 'Doom Eternal|2020|id Software', 'It Takes Two|2021|Hazelight Studios', 'Cuphead|2017|Studio MDHR', 'Forza Horizon 5|2021|Playground Games',
], [
  'Doom|1993|id Software', 'Quake|1996|id Software', 'Half-Life|1998|Valve', 'StarCraft|1998|Blizzard Entertainment', 'Max Payne|2001|Remedy Entertainment', 'Alan Wake|2010|Remedy Entertainment',
  'Trials Evolution|2012|RedLynx', 'Noita|2020|Nolla Games', 'Baldur’s Gate|1998|BioWare', 'Age of Empires II|1999|Ensemble Studios', 'Crash Bandicoot|1996|Naughty Dog', 'Spyro the Dragon|1998|Insomniac Games',
  'Shadow of the Colossus|2005|Team Ico', 'Deus Ex|2000|Ion Storm', 'Psychonauts|2005|Double Fine', 'Dead Space|2008|Visceral Games', 'Celeste|2018|Maddy Makes Games', 'Disco Elysium|2019|ZA/UM',
  'Demon’s Souls|2009|FromSoftware', 'Metroid Prime|2002|Retro Studios', 'Banjo-Kazooie|1998|Rare', 'Outer Wilds|2019|Mobius Digital', 'Crysis|2007|Crytek', 'Gears of War|2006|Epic Games',
]];

// "Character|game or series", easy to hard.
export const CHARACTERS = [[
  'Luigi|Super Mario', 'Princess Peach|Super Mario', 'Pikachu|Pokémon', 'Link|The Legend of Zelda', 'Master Chief|Halo', 'Kratos|God of War', 'Lara Croft|Tomb Raider', 'Geralt of Rivia|The Witcher', 'Steve|Minecraft',
  'Tails|Sonic the Hedgehog', 'Trevor Philips|Grand Theft Auto', 'Ellie|The Last of Us', 'Nathan Drake|Uncharted', 'Pac-Man’s ghost Blinky|Pac-Man', 'Arthur Morgan|Red Dead Redemption', 'Agent 47|Hitman', 'Tracer|Overwatch', 'Jinx|League of Legends',
], [
  'Gordon Freeman|Half-Life', 'GLaDOS|Portal', 'Solid Snake|Metal Gear', 'Leon S. Kennedy|Resident Evil', 'Samus Aran|Metroid', 'Ezio Auditore|Assassin’s Creed', 'Cloud Strife|Final Fantasy', 'Commander Shepard|Mass Effect', 'Aloy|Horizon',
  'Marcus Fenix|Gears of War', 'Sam Fisher|Splinter Cell', 'Jett|Valorant', 'Johnny Silverhand|Cyberpunk 2077', 'Captain Price|Call of Duty', 'Vaas Montenegro|Far Cry', 'Scorpion|Mortal Kombat', 'Ryu|Street Fighter', 'Handsome Jack|Borderlands', 'Bloodhound|Apex Legends', 'Astarion|Baldur’s Gate',
], [
  'Jesse Faden|Control', 'Big Daddy|BioShock', 'Isaac Clarke|Dead Space', 'JC Denton|Deus Ex', 'Pyramid Head|Silent Hill', 'Corvo Attano|Dishonored', 'Faith Connors|Mirror’s Edge', 'Sarah Kerrigan|StarCraft', 'Phoenix Wright|Ace Attorney',
  'Kazuya Mishima|Tekken', 'Solaire of Astora|Dark Souls', 'Zagreus|Hades', 'Artyom|Metro', 'Alyx Vance|Half-Life', 'Kasumi Yoshizawa|Persona', 'Kazuma Kiryu|Yakuza', 'Sans|Undertale', 'HK-47|Star Wars: Knights of the Old Republic', 'Madeline|Celeste', 'Garrett|Thief',
]];
