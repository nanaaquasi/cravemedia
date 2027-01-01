import type { Challenge } from "./challenge";
import type { Format } from "./tracking";
function collection(
  id: string,
  name: string,
  type: Format,
  rows: [string, string, string][],
): Challenge {
  const prefix =
    type === "book"
      ? "https://covers.openlibrary.org/b/id/"
      : type === "anime"
        ? "https://s4.anilist.co/file/anilistcdn/media/anime/cover/medium/"
        : "https://image.tmdb.org/t/p/w342/";
  return {
    id,
    name,
    creator: "craveo",
    items: rows.map(([id, title, path]) => ({
      id,
      key: type + ":" + id,
      type,
      title,
      poster: prefix + path,
    })),
  };
}
export const catalog = [
  collection("sci-fi", "Sci-Fi Essentials", "movie", [
    ["157336", "Interstellar", "yQvGrMoipbRoddT0ZR8tPoR7NfX.jpg"],
    ["438631", "Dune", "v1tRXZ4JtD2Iv6fjkPvT4GiwslV.jpg"],
    ["603", "The Matrix", "dXNAPwY7VrqMAo51EKhhCJfaGb5.jpg"],
    ["27205", "Inception", "ljsZTbVsrQSqZgWeep2B1QiDKuh.jpg"],
    ["329865", "Arrival", "pEzNVQfdzYDzVK0XqxERIw2x2se.jpg"],
    ["335984", "Blade Runner 2049", "gajva2L0rPYkEWjzgFlBXCAVBE5.jpg"],
    ["62", "2001: A Space Odyssey", "ve72VxNqjGM69Uky4WTo2bK6rfq.jpg"],
    ["264660", "Ex Machina", "dmJW8IAKHKxFNiUnoDR7JfsK7Rp.jpg"],
    ["286217", "The Martian", "5BHuvQ6p9kfc091Z8RiFNhCwL4b.jpg"],
    ["165", "Back to the Future Part II", "hQq8xZe5uLjFzSBt4LanNP7SQjl.jpg"],
    [
      "545611",
      "Everything Everywhere All at Once",
      "u68AjlvlutfEIcpmbYpKcdi09ut.jpg",
    ],
    ["24428", "The Avengers", "RYMX2wcKCBAr24UyPD7xwmjaTn.jpg"],
  ]),
  collection("one-more-episode", "Just One More Episode", "tv", [
    ["95396", "Severance", "pPHpeI2X1qEd1CS1SeyrdhZ4qnT.jpg"],
    ["1396", "Breaking Bad", "anFx9aTOOYqgS3v7x3R84Kz67ly.jpg"],
    ["66732", "Stranger Things", "uOOtwVbSr4QDjAGIifLDwpb2Pdl.jpg"],
    ["1399", "Game of Thrones", "1XS1oqL89opfnbLl8WnZY1O1uJx.jpg"],
    ["60574", "Peaky Blinders", "vUUqzWa2LnHIVqkaKVlVGkVcZIW.jpg"],
    ["87108", "Chernobyl", "hlLXt2tOPT6RRnjiUmoxyG1LTFi.jpg"],
    ["136315", "The Bear", "eKfVzzEazSIjJMrw9ADa2x8ksLz.jpg"],
    ["94997", "House of the Dragon", "7V0Ebks0GgpKvQ7QbLAIdX5dos4.jpg"],
    ["1421", "Modern Family", "klL4yhwiU8aF4AuF5dCfJA9sRnS.jpg"],
    ["100088", "The Last of Us", "dmo6TYuuJgaYinXBPjrgG9mB5od.jpg"],
    ["111803", "The White Lotus", "gbSaK9v1CbcYH1ISgbM7XObD2dW.jpg"],
    ["46648", "True Detective", "cuV2O5ZyDLHSOWzg3nLVljp1ubw.jpg"],
  ]),
  collection("anime", "Anime Hall of Fame", "anime", [
    ["16498", "Attack on Titan", "bx16498-buvcRTBx4NSm.jpg"],
    ["1", "Cowboy Bebop", "bx1-GCsPm7waJ4kS.png"],
    ["1535", "Death Note", "bx1535-kUgkcrfOrkUM.jpg"],
    ["5114", "Fullmetal Alchemist: Brotherhood", "bx5114-nSWCgQlmOMtj.jpg"],
    ["20", "Naruto", "bx20-dE6UHbFFg1A5.jpg"],
    ["21", "One Piece", "bx21-ELSYx3yMPcKM.jpg"],
    ["11061", "Hunter x Hunter", "bx11061-y5gsT1hoHuHw.png"],
    ["21519", "Your Name.", "bx21519-SUo3ZQuCbYhJ.png"],
    ["101922", "Demon Slayer", "bx101922-WBsBl0ClmgYL.jpg"],
    ["113415", "Jujutsu Kaisen", "bx113415-LHBAeoZDIsnF.jpg"],
    ["154587", "Frieren", "bx154587-qQTzQnEJJ3oB.jpg"],
  ]),
  collection("page-to-screen", "From Page to Screen", "book", [
    ["OL27482W", "The Hobbit", "14627509-M.jpg"],
    ["OL5735363W", "The Hunger Games", "12646537-M.jpg"],
    ["OL893414W", "Dune", "11481354-M.jpg"],
    ["OL27513W", "The Fellowship of the Ring", "14627060-M.jpg"],
    ["OL492658W", "The Lightning Thief", "7239831-M.jpg"],
    ["OL28988W", "Northern Lights", "8747028-M.jpg"],
    ["OL71037W", "The Lion, the Witch and the Wardrobe", "8441376-M.jpg"],
    ["OL6027236W", "The Maze Runner", "10464801-M.jpg"],
    ["OL486967W", "The Princess Bride", "9284881-M.jpg"],
    ["OL679358W", "Coraline", "14171421-M.jpg"],
    ["OL2271589W", "The Neverending Story", "7383413-M.jpg"],
    ["OL15833328W", "Stardust", "8216379-M.jpg"],
  ]),
];
