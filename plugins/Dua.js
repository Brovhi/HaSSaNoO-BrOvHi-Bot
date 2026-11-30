export default {
    name: 'dua',
    category: 'Islamic',
    description: 'Random Islamic Dua',
    async run({ reply }) {
        const duas = [
            "🤲 *Dua:* Allahumma inni as'alukal-huda wat-tuqa wal-'afafa wal-ghina. (Ya Allah, main tujhse hidayat, taqwa, paakizgi aur khushhali maangta hoon).",
            "🤲 *Dua:* Rabbana atina fid-dunya hasanatan wa fil-akhirati hasanatan wa qina 'adhaban-nar. (Aye hamare Rubb, humein duniya aur aakhirat ki bhalai de aur jahannam se bacha).",
            "🤲 *Dua:* Astaghfirullahal-lazi la ilaha illa huwal-hayyul-qayyumu wa atubu ilayh. (Main Allah se maafi maangta hoon...)."
        ];
        await reply(duas[Math.floor(Math.random() * duas.length)]);
    }
};
