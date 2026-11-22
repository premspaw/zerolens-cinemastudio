import { useCallback } from 'react'
import { useAppStore } from '../store'
import { SHORTS_COST } from '../config/shortsConfig'

export const useShorts = () => {
    const { userShorts, spendShorts, refundShorts, fetchBalance, isAdmin } = useAppStore()
    const userProfile = useAppStore(s => s.userProfile)

    const cleanShorts = Math.round((Number(userShorts) || 0) * 100) / 100
    const isUserAdmin = userProfile?.role === 'admin' || userProfile?.email === 'premspaw@gmail.com' || isAdmin

    const spend = async (costKey, overrideAmount = null, idempotencyKey = null) => {
        const amount = overrideAmount !== null ? overrideAmount : SHORTS_COST[costKey]
        if (!amount) return { success: false, reason: 'unknown_cost' }
        const targetUserId = userProfile?.id || (isUserAdmin ? 'local_admin' : null)
        if (!targetUserId) return { success: false, reason: 'unauthenticated' }

        if (cleanShorts >= amount) {
            return await spendShorts(targetUserId, amount, costKey, idempotencyKey)
        }

        // If admin with low balance, deduct available and allow generation to proceed
        if (isUserAdmin) {
            if (cleanShorts > 0) {
                await spendShorts(targetUserId, cleanShorts, costKey, idempotencyKey)
            }
            return { success: true };
        }

        return { success: false, reason: 'insufficient_funds' }
    }

    const refund = async (costKey, overrideAmount = null) => {
        const amount = overrideAmount !== null ? overrideAmount : SHORTS_COST[costKey]
        if (!amount) return
        const targetUserId = userProfile?.id || (isUserAdmin ? 'local_admin' : null)
        if (!targetUserId) return
        await refundShorts(targetUserId, amount, costKey)
    }

    const canAfford = (costKey, overrideAmount = null) => {
        if (isUserAdmin) return true
        const amount = overrideAmount !== null ? overrideAmount : (SHORTS_COST[costKey] || 0)
        return cleanShorts >= amount
    }

    const refresh = useCallback((uid) => fetchBalance(uid || userProfile?.id), [fetchBalance, userProfile?.id])

    return { shorts: cleanShorts, isAdmin: isUserAdmin, spend, refund, canAfford, refresh }
}
