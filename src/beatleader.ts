export interface PlayerScores {
	metadata: { itemsPerPage: number; page: number; total: number }
	data: {
		id: number
		baseScore: number
		modifiedScore: number
		accuracy: number
		pp: number
		rank: number
		timepost: number
		weight: number
		accLeft: number
		accRight: number
		badCuts: number
		missedNotes: number
		leaderboard: {
			song: {
				name: string
				subName: string
				author: string
				mapper: string
				fullCoverImage: string
			}
			difficulty: { difficultyName: string; modeName: string; stars: number | null }
		}
	}[]
}
