import { useState, useEffect, useMemo } from "react"
import { Plus, History, Users, Wallet, TrendingUp, TrendingDown, Trash2, Search, X, Eye, RotateCcw, Pencil } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

// Types
type Player = {
    id: string
    name: string
}

type Transaction = {
    id: string
    playerId: string
    amount: number
    type: "UP" | "DOWN"
    timestamp: number
}

type SaveData = {
    players: Player[]
    transactions: Transaction[]
}

// File storage helper - uses Tauri fs API when available, falls back to localStorage
const DATA_FILE = "gambling_data.json"

const isTauri = () => {
    return typeof window !== 'undefined' && '__TAURI__' in window
}

const saveToFile = async (data: SaveData) => {
    if (isTauri()) {
        try {
            const { writeTextFile, BaseDirectory } = await import('@tauri-apps/api/fs')
            // Try to save to app directory
            try {
                await writeTextFile(DATA_FILE, JSON.stringify(data, null, 2), { dir: BaseDirectory.App })
            } catch {
                // Fallback to resource dir
                await writeTextFile(DATA_FILE, JSON.stringify(data, null, 2), { dir: BaseDirectory.Resource })
            }
        } catch (e) {
            console.error('Failed to save to file:', e)
            // Fallback to localStorage
            localStorage.setItem("gambling_data", JSON.stringify(data))
        }
    } else {
        localStorage.setItem("gambling_data", JSON.stringify(data))
    }
}

const loadFromFile = async (): Promise<SaveData> => {
    const defaultData: SaveData = { players: [], transactions: [] }

    if (isTauri()) {
        try {
            const { readTextFile, BaseDirectory, exists } = await import('@tauri-apps/api/fs')
            // Try app dir first
            try {
                const fileExists = await exists(DATA_FILE, { dir: BaseDirectory.App })
                if (fileExists) {
                    const content = await readTextFile(DATA_FILE, { dir: BaseDirectory.App })
                    return JSON.parse(content)
                }
            } catch { }
            // Try resource dir
            try {
                const fileExists = await exists(DATA_FILE, { dir: BaseDirectory.Resource })
                if (fileExists) {
                    const content = await readTextFile(DATA_FILE, { dir: BaseDirectory.Resource })
                    return JSON.parse(content)
                }
            } catch { }
            return defaultData
        } catch (e) {
            console.error('Failed to load from file:', e)
            // Fallback to localStorage
            const saved = localStorage.getItem("gambling_data")
            return saved ? JSON.parse(saved) : defaultData
        }
    } else {
        const saved = localStorage.getItem("gambling_data")
        return saved ? JSON.parse(saved) : defaultData
    }
}

export default function App() {
    const [players, setPlayers] = useState<Player[]>([])
    const [transactions, setTransactions] = useState<Transaction[]>([])
    const [isLoaded, setIsLoaded] = useState(false)

    // Input states
    const [newPlayerName, setNewPlayerName] = useState("")
    const [selectedPlayerId, setSelectedPlayerId] = useState<string>("")
    const [amount, setAmount] = useState<string>("")
    const [playerSearch, setPlayerSearch] = useState("")
    const [viewDetailPlayerId, setViewDetailPlayerId] = useState<string | null>(null)
    const [editingTransaction, setEditingTransaction] = useState<{ id: string, amount: string } | null>(null)

    // Load data on mount
    useEffect(() => {
        loadFromFile().then(data => {
            setPlayers(data.players)
            setTransactions(data.transactions)
            setIsLoaded(true)
        })
    }, [])

    // Save data when changed
    useEffect(() => {
        if (isLoaded) {
            saveToFile({ players, transactions })
        }
    }, [players, transactions, isLoaded])

    // Handlers
    const addPlayer = () => {
        if (!newPlayerName.trim()) return
        const newPlayer: Player = {
            id: crypto.randomUUID(),
            name: newPlayerName.trim()
        }
        setPlayers([...players, newPlayer])
        setNewPlayerName("")
        if (players.length === 0) setSelectedPlayerId(newPlayer.id)
    }

    const removePlayer = (id: string) => {
        if (confirm("确认删除此玩家？")) {
            setPlayers(players.filter(p => p.id !== id))
            setTransactions(transactions.filter(t => t.playerId !== id))
            if (selectedPlayerId === id) setSelectedPlayerId("")
        }
    }

    const clearAllRecords = () => {
        if (confirm("⚠️ 确认清空所有交易记录？\n\n玩家将保留，仅清除所有上分/下分记录\n所有玩家积分将归零\n\n此操作不可撤销！")) {
            setTransactions([])
            setViewDetailPlayerId(null)
        }
    }

    const updateTransaction = (txId: string, newAmount: number) => {
        if (isNaN(newAmount) || newAmount <= 0) {
            alert("请输入有效的正数金额")
            return
        }
        setTransactions(transactions.map(t =>
            t.id === txId ? { ...t, amount: newAmount } : t
        ))
        setEditingTransaction(null)
    }

    const deleteTransaction = (txId: string) => {
        if (confirm("确认删除这条记录？")) {
            setTransactions(transactions.filter(t => t.id !== txId))
        }
    }

    const addTransaction = (type: "UP" | "DOWN") => {
        if (!selectedPlayerId || !amount || isNaN(Number(amount))) return

        const newTx: Transaction = {
            id: crypto.randomUUID(),
            playerId: selectedPlayerId,
            amount: Number(amount),
            type,
            timestamp: Date.now()
        }

        setTransactions([newTx, ...transactions])
        setAmount("")
    }

    const getPlayerBalance = (playerId: string) => {
        return transactions
            .filter(t => t.playerId === playerId)
            .reduce((acc, t) => acc + (t.type === "UP" ? t.amount : -t.amount), 0)
    }

    const totalPool = transactions.reduce((acc, t) => acc + (t.type === "UP" ? t.amount : -t.amount), 0)

    const filteredPlayers = useMemo(() => {
        if (!playerSearch.trim()) return players
        return players.filter(p => p.name.toLowerCase().includes(playerSearch.toLowerCase()))
    }, [players, playerSearch])

    // Sorted players by balance (high to low)
    const sortedPlayers = useMemo(() => {
        return [...players].sort((a, b) => getPlayerBalance(b.id) - getPlayerBalance(a.id))
    }, [players, transactions])

    // Get player transactions for detail view
    const viewDetailPlayer = players.find(p => p.id === viewDetailPlayerId)
    const viewDetailTransactions = useMemo(() => {
        if (!viewDetailPlayerId) return []
        return transactions.filter(t => t.playerId === viewDetailPlayerId)
    }, [viewDetailPlayerId, transactions])

    return (
        <div className="min-h-screen bg-slate-950 text-slate-100 p-8 font-sans transition-colors duration-300">
            <div className="max-w-7xl mx-auto space-y-8">

                {/* Header */}
                <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-800 pb-6">
                    <div className="flex items-center gap-3">
                        <div className="p-3 bg-violet-600/20 rounded-xl border border-violet-500/30">
                            <Wallet className="w-8 h-8 text-violet-400" />
                        </div>
                        <div>
                            <h1 className="text-3xl font-bold bg-gradient-to-r from-violet-400 to-fuchsia-400 bg-clip-text text-transparent">
                                赌局记账本
                            </h1>
                            <p className="text-slate-400">高效管理积分与资金</p>
                        </div>
                    </div>

                    <div className="flex items-center gap-6">
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={clearAllRecords}
                            className="border-rose-500/30 text-rose-400 hover:bg-rose-500/10 hover:text-rose-300"
                        >
                            <RotateCcw className="w-4 h-4 mr-2" />
                            清空记录
                        </Button>
                        <div className="text-right">
                            <p className="text-sm font-medium text-slate-400">总积分池</p>
                            <p className={`text-2xl font-bold ${totalPool >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                                {totalPool > 0 ? '+' : ''}{totalPool.toLocaleString()}
                            </p>
                        </div>
                    </div>
                </header>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                    {/* Left Column */}
                    <div className="lg:col-span-4 space-y-6">

                        {/* Add Player Card */}
                        <Card className="bg-slate-900/50 border-slate-800 backdrop-blur-sm">
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2">
                                    <Users className="w-5 h-5 text-indigo-400" />
                                    添加玩家
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="flex gap-2">
                                <Input
                                    placeholder="输入玩家姓名 (如: 张三)"
                                    value={newPlayerName}
                                    onChange={(e) => setNewPlayerName(e.target.value)}
                                    onKeyDown={(e) => e.key === 'Enter' && addPlayer()}
                                    className="bg-slate-950 border-slate-700 focus-visible:ring-indigo-500 text-white placeholder:text-slate-500"
                                />
                                <Button onClick={addPlayer} className="bg-indigo-600 hover:bg-indigo-700">
                                    <Plus className="w-4 h-4" />
                                </Button>
                            </CardContent>
                        </Card>

                        {/* Transaction Input */}
                        <Card className="bg-slate-900/50 border-slate-800 backdrop-blur-sm relative overflow-hidden">
                            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-500 to-purple-500"></div>
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2">
                                    <Wallet className="w-5 h-5 text-purple-400" />
                                    录入记录
                                </CardTitle>
                                <CardDescription>选择玩家并输入金额</CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                {players.length === 0 ? (
                                    <div className="text-center py-6 text-slate-500">
                                        暂无玩家，请先添加玩家
                                    </div>
                                ) : (
                                    <>
                                        {/* Search input for players */}
                                        <div className="relative">
                                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                                            <Input
                                                placeholder="搜索玩家..."
                                                value={playerSearch}
                                                onChange={(e) => setPlayerSearch(e.target.value)}
                                                className="pl-9 bg-slate-950 border-slate-700 text-white placeholder:text-slate-500"
                                            />
                                        </div>

                                        {/* Player list - scrollable for many players */}
                                        <div className="max-h-60 overflow-y-auto pr-1 space-y-1 custom-scrollbar">
                                            {filteredPlayers.length === 0 ? (
                                                <div className="text-center py-4 text-slate-500 text-sm">
                                                    未找到匹配的玩家
                                                </div>
                                            ) : (
                                                filteredPlayers.map(p => (
                                                    <button
                                                        key={p.id}
                                                        onClick={() => setSelectedPlayerId(p.id)}
                                                        className={`w-full p-3 rounded-lg border text-left transition-all flex justify-between items-center ${selectedPlayerId === p.id
                                                            ? 'bg-purple-600/20 border-purple-500 text-purple-200 shadow-[0_0_15px_rgba(168,85,247,0.2)]'
                                                            : 'bg-slate-950 border-slate-800 hover:border-slate-600 text-slate-300'
                                                            }`}
                                                    >
                                                        <span className="font-medium truncate">{p.name}</span>
                                                        <span className={`text-sm font-mono ${getPlayerBalance(p.id) >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                                                            {getPlayerBalance(p.id) > 0 ? '+' : ''}{getPlayerBalance(p.id)}
                                                        </span>
                                                    </button>
                                                ))
                                            )}
                                        </div>

                                        <div className="space-y-4 pt-4 border-t border-slate-800/50">
                                            <Input
                                                type="number"
                                                placeholder="输入金额 (如: 100)"
                                                value={amount}
                                                onChange={(e) => setAmount(e.target.value)}
                                                className="text-lg bg-slate-950 border-slate-700 h-12 text-white placeholder:text-slate-500"
                                            />
                                            <div className="grid grid-cols-2 gap-4">
                                                <Button
                                                    size="lg"
                                                    onClick={() => addTransaction("UP")}
                                                    className="bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg shadow-emerald-900/20"
                                                    disabled={!selectedPlayerId || !amount}
                                                >
                                                    <TrendingUp className="w-5 h-5 mr-2" />
                                                    上分 (+)
                                                </Button>
                                                <Button
                                                    size="lg"
                                                    onClick={() => addTransaction("DOWN")}
                                                    className="bg-rose-600 hover:bg-rose-700 text-white shadow-lg shadow-rose-900/20"
                                                    disabled={!selectedPlayerId || !amount}
                                                >
                                                    <TrendingDown className="w-5 h-5 mr-2" />
                                                    下分 (-)
                                                </Button>
                                            </div>
                                        </div>
                                    </>
                                )}
                            </CardContent>
                        </Card>
                    </div>

                    {/* Right Column */}
                    <div className="lg:col-span-8 flex flex-col gap-6">

                        {/* Player Leaderboard - Fixed height table sorted by score */}
                        <Card className="bg-slate-900/50 border-slate-800 backdrop-blur-sm">
                            <CardHeader className="pb-2">
                                <div className="flex justify-between items-center">
                                    <CardTitle className="flex items-center gap-2">
                                        <Users className="w-5 h-5 text-cyan-400" />
                                        玩家积分榜
                                    </CardTitle>
                                    <span className="text-sm text-slate-500">共 {players.length} 人</span>
                                </div>
                            </CardHeader>
                            <CardContent className="p-0">
                                {players.length === 0 ? (
                                    <div className="border border-dashed border-slate-700 rounded-lg p-8 m-6 flex flex-col items-center justify-center text-slate-500">
                                        <Users className="w-12 h-12 mb-4 opacity-50" />
                                        <p>添加玩家后查看积分</p>
                                    </div>
                                ) : (
                                    <div className="h-64 overflow-y-auto custom-scrollbar">
                                        <Table>
                                            <TableHeader className="sticky top-0 bg-slate-900 z-10">
                                                <TableRow className="border-slate-800 hover:bg-transparent">
                                                    <TableHead className="text-slate-400 w-12 text-center">排名</TableHead>
                                                    <TableHead className="text-slate-400">玩家</TableHead>
                                                    <TableHead className="text-right text-slate-400">净积分</TableHead>
                                                    <TableHead className="text-slate-400 w-12"></TableHead>
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                                {sortedPlayers.map((player, index) => {
                                                    const bal = getPlayerBalance(player.id);
                                                    return (
                                                        <TableRow key={player.id} className="border-slate-800 hover:bg-slate-800/30 group">
                                                            <TableCell className="text-center">
                                                                <span className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold ${index === 0 ? 'bg-yellow-500/20 text-yellow-400' :
                                                                    index === 1 ? 'bg-slate-400/20 text-slate-300' :
                                                                        index === 2 ? 'bg-amber-600/20 text-amber-500' :
                                                                            'bg-slate-800 text-slate-500'
                                                                    }`}>
                                                                    {index + 1}
                                                                </span>
                                                            </TableCell>
                                                            <TableCell className="font-medium text-slate-200">
                                                                <button
                                                                    onClick={() => setViewDetailPlayerId(player.id)}
                                                                    className="flex items-center gap-2 hover:text-purple-400 transition-colors"
                                                                >
                                                                    <Eye className="w-4 h-4 opacity-50" />
                                                                    {player.name}
                                                                </button>
                                                            </TableCell>
                                                            <TableCell className={`text-right font-mono font-bold text-lg ${bal >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                                                                {bal > 0 ? '+' : ''}{bal}
                                                            </TableCell>
                                                            <TableCell>
                                                                <button
                                                                    onClick={() => removePlayer(player.id)}
                                                                    className="p-1 text-slate-600 hover:text-rose-400 opacity-0 group-hover:opacity-100 transition-opacity"
                                                                >
                                                                    <Trash2 className="w-4 h-4" />
                                                                </button>
                                                            </TableCell>
                                                        </TableRow>
                                                    )
                                                })}
                                            </TableBody>
                                        </Table>
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                        {/* History Table */}
                        <Card className="flex-1 bg-slate-900/50 border-slate-800 backdrop-blur-sm min-h-[300px]">
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2">
                                    <History className="w-5 h-5 text-blue-400" />
                                    交易记录
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                <div className="max-h-80 overflow-y-auto custom-scrollbar">
                                    <Table>
                                        <TableHeader>
                                            <TableRow className="border-slate-800 hover:bg-transparent">
                                                <TableHead className="text-slate-400">时间</TableHead>
                                                <TableHead className="text-slate-400">玩家</TableHead>
                                                <TableHead className="text-slate-400">类型</TableHead>
                                                <TableHead className="text-right text-slate-400">金额</TableHead>
                                                <TableHead className="text-center text-slate-400 w-20">操作</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {transactions.length === 0 ? (
                                                <TableRow className="border-slate-800 hover:bg-transparent">
                                                    <TableCell colSpan={5} className="text-center text-slate-500 py-8">
                                                        暂无交易记录
                                                    </TableCell>
                                                </TableRow>
                                            ) : (
                                                transactions.map((t) => {
                                                    const player = players.find(p => p.id === t.playerId)
                                                    const isEditing = editingTransaction?.id === t.id
                                                    return (
                                                        <TableRow key={t.id} className="border-slate-800 hover:bg-slate-800/30 group">
                                                            <TableCell className="text-slate-500 font-mono text-xs">
                                                                {new Date(t.timestamp).toLocaleTimeString('zh-CN')}
                                                            </TableCell>
                                                            <TableCell className="font-medium text-slate-300">
                                                                {player?.name || '未知'}
                                                            </TableCell>
                                                            <TableCell>
                                                                <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${t.type === 'UP'
                                                                    ? 'bg-emerald-500/10 text-emerald-400'
                                                                    : 'bg-rose-500/10 text-rose-400'
                                                                    }`}>
                                                                    {t.type === 'UP' ? '上分 (+)' : '下分 (-)'}
                                                                </span>
                                                            </TableCell>
                                                            <TableCell className="text-right">
                                                                {isEditing ? (
                                                                    <div className="flex items-center justify-end gap-2">
                                                                        <Input
                                                                            type="number"
                                                                            value={editingTransaction.amount}
                                                                            onChange={(e) => setEditingTransaction({ id: t.id, amount: e.target.value })}
                                                                            className="w-20 h-7 text-sm bg-slate-950 border-slate-600 text-white"
                                                                            autoFocus
                                                                            onKeyDown={(e) => {
                                                                                if (e.key === 'Enter') updateTransaction(t.id, Number(editingTransaction.amount))
                                                                                if (e.key === 'Escape') setEditingTransaction(null)
                                                                            }}
                                                                        />
                                                                        <Button size="sm" className="h-7 px-2 bg-emerald-600 hover:bg-emerald-700" onClick={() => updateTransaction(t.id, Number(editingTransaction.amount))}>
                                                                            确定
                                                                        </Button>
                                                                        <Button size="sm" variant="outline" className="h-7 px-2" onClick={() => setEditingTransaction(null)}>
                                                                            取消
                                                                        </Button>
                                                                    </div>
                                                                ) : (
                                                                    <span className={`font-mono font-medium ${t.type === 'UP' ? 'text-emerald-400' : 'text-rose-400'}`}>
                                                                        {t.type === 'UP' ? '+' : '-'}{t.amount}
                                                                    </span>
                                                                )}
                                                            </TableCell>
                                                            <TableCell className="text-center">
                                                                {!isEditing && (
                                                                    <div className="flex items-center justify-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                                                        <button
                                                                            onClick={() => setEditingTransaction({ id: t.id, amount: String(t.amount) })}
                                                                            className="p-1 text-slate-500 hover:text-blue-400 transition-colors"
                                                                            title="修改金额"
                                                                        >
                                                                            <Pencil className="w-3.5 h-3.5" />
                                                                        </button>
                                                                        <button
                                                                            onClick={() => deleteTransaction(t.id)}
                                                                            className="p-1 text-slate-500 hover:text-rose-400 transition-colors"
                                                                            title="删除记录"
                                                                        >
                                                                            <Trash2 className="w-3.5 h-3.5" />
                                                                        </button>
                                                                    </div>
                                                                )}
                                                            </TableCell>
                                                        </TableRow>
                                                    )
                                                })
                                            )}
                                        </TableBody>
                                    </Table>
                                </div>
                            </CardContent>
                        </Card>
                    </div>
                </div>
            </div>

            {/* Player Detail Modal */}
            {viewDetailPlayerId && viewDetailPlayer && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setViewDetailPlayerId(null)}>
                    <div
                        className="bg-slate-900 border border-slate-700 rounded-xl shadow-2xl w-full max-w-2xl max-h-[80vh] overflow-hidden"
                        onClick={e => e.stopPropagation()}
                    >
                        {/* Modal Header */}
                        <div className="flex items-center justify-between p-6 border-b border-slate-800">
                            <div className="flex items-center gap-4">
                                <div className="p-3 bg-purple-600/20 rounded-xl border border-purple-500/30">
                                    <Users className="w-6 h-6 text-purple-400" />
                                </div>
                                <div>
                                    <h2 className="text-xl font-bold text-slate-100">{viewDetailPlayer.name}</h2>
                                    <p className="text-slate-400 text-sm">交易明细</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-4">
                                <div className="text-right">
                                    <p className="text-xs text-slate-500">当前净积分</p>
                                    <p className={`text-2xl font-bold font-mono ${getPlayerBalance(viewDetailPlayerId) >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                                        {getPlayerBalance(viewDetailPlayerId) > 0 ? '+' : ''}{getPlayerBalance(viewDetailPlayerId)}
                                    </p>
                                </div>
                                <button
                                    onClick={() => setViewDetailPlayerId(null)}
                                    className="p-2 hover:bg-slate-800 rounded-lg transition-colors"
                                >
                                    <X className="w-5 h-5 text-slate-400" />
                                </button>
                            </div>
                        </div>

                        {/* Modal Content */}
                        <div className="p-6">
                            {/* Summary Stats */}
                            <div className="grid grid-cols-3 gap-4 mb-6">
                                <div className="bg-slate-800/50 rounded-lg p-4 text-center">
                                    <p className="text-xs text-slate-500 mb-1">总交易次数</p>
                                    <p className="text-xl font-bold text-slate-200">{viewDetailTransactions.length}</p>
                                </div>
                                <div className="bg-emerald-500/10 rounded-lg p-4 text-center">
                                    <p className="text-xs text-emerald-400 mb-1">上分总额</p>
                                    <p className="text-xl font-bold text-emerald-400">
                                        +{viewDetailTransactions.filter(t => t.type === 'UP').reduce((sum, t) => sum + t.amount, 0)}
                                    </p>
                                </div>
                                <div className="bg-rose-500/10 rounded-lg p-4 text-center">
                                    <p className="text-xs text-rose-400 mb-1">下分总额</p>
                                    <p className="text-xl font-bold text-rose-400">
                                        -{viewDetailTransactions.filter(t => t.type === 'DOWN').reduce((sum, t) => sum + t.amount, 0)}
                                    </p>
                                </div>
                            </div>

                            {/* Transaction List */}
                            <div className="h-64 overflow-y-auto custom-scrollbar">
                                {viewDetailTransactions.length === 0 ? (
                                    <div className="text-center py-8 text-slate-500">
                                        暂无交易记录
                                    </div>
                                ) : (
                                    <Table>
                                        <TableHeader className="sticky top-0 bg-slate-900 z-10">
                                            <TableRow className="border-slate-800 hover:bg-transparent">
                                                <TableHead className="text-slate-400">时间</TableHead>
                                                <TableHead className="text-slate-400">类型</TableHead>
                                                <TableHead className="text-right text-slate-400">金额</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {viewDetailTransactions.map(t => (
                                                <TableRow key={t.id} className="border-slate-800 hover:bg-slate-800/30">
                                                    <TableCell className="text-slate-400 font-mono text-sm">
                                                        {new Date(t.timestamp).toLocaleString('zh-CN')}
                                                    </TableCell>
                                                    <TableCell>
                                                        <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${t.type === 'UP'
                                                            ? 'bg-emerald-500/10 text-emerald-400'
                                                            : 'bg-rose-500/10 text-rose-400'
                                                            }`}>
                                                            {t.type === 'UP' ? '上分 (+)' : '下分 (-)'}
                                                        </span>
                                                    </TableCell>
                                                    <TableCell className={`text-right font-mono font-bold text-lg ${t.type === 'UP' ? 'text-emerald-400' : 'text-rose-400'
                                                        }`}>
                                                        {t.type === 'UP' ? '+' : '-'}{t.amount}
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
