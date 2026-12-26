import { ApiAnalysisService } from './ApiAnalysisService'
import { DemoAnalysisService } from './DemoAnalysisService'

export { ApiError } from './ApiAnalysisService'

// The mode switch is intentionally kept in one place: AnalysisProvider.
export const apiAnalysisService = new ApiAnalysisService()
export const demoAnalysisService = new DemoAnalysisService()
